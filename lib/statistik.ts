import { count, desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "./db";
import * as schema from "./db/schema";
import { STATUS_CATATAN, STATUS_LAPORAN } from "./validasi";

const {
  catatan: c,
  laporan: l,
  mataKuliah: m,
  pengguna: p,
  rating: r,
  riwayatUnduhan: ru,
} = schema;

export const TARGET_CATATAN_V1 = 100;
export const TARGET_MATKUL_V1 = 5;
const HARI = 24 * 60 * 60 * 1000;
const WIB = 7 * 60 * 60 * 1000;

function initPetaStatus<T extends readonly string[]>(daftar: T) {
  const hasil: Record<string, number> = {};
  for (const s of daftar) hasil[s] = 0;
  return hasil as Record<T[number], number>;
}

/**
 * Statistik 30 hari terakhir untuk dasbor admin (SKPL-F-24).
 * Mencakup jumlah pengguna, catatan per status, catatan per mata kuliah, unduhan, laporan,
 * tren harian, dan pemantauan target rilis v1.0 (≥ 100 catatan dari ≥ 5 mata kuliah).
 */
export async function ambilStatistikAdmin(conn: Db, hari = 30, sekarang = new Date()) {
  const jendelaHari = Math.min(365, Math.max(1, Math.trunc(hari) || 30));
  // pukul 00.00 WIB di hari pertama deret harian, supaya angka utama sama dengan jumlah batangnya
  const hariIni = Math.floor((sekarang.getTime() + WIB) / HARI);
  const sejak = new Date((hariIni - (jendelaHari - 1)) * HARI - WIB);

  const [
    [penggunaTotal],
    [penggunaBaru],
    statusCatatanTotalRows,
    statusCatatanPeriodeRows,
    catatanPerMatkulRows,
    [unduhanTotal],
    [unduhanPeriode],
    [ratingTotal],
    [ratingPeriode],
    statusLaporanTotalRows,
    statusLaporanPeriodeRows,
    trenPenggunaRows,
    trenCatatanRows,
    trenUnduhanRows,
    trenLaporanRows,
  ] = await Promise.all([
    conn.select({ n: count() }).from(p),
    conn.select({ n: count() }).from(p).where(gte(p.dibuat, sejak)),
    conn.select({ status: c.status, n: count() }).from(c).groupBy(c.status),
    conn
      .select({ status: c.status, n: count() })
      .from(c)
      .where(gte(c.dibuat, sejak))
      .groupBy(c.status),
    conn
      .select({
        slug: m.slug,
        kode: m.kode,
        nama: m.nama,
        semester: m.semester,
        prodi: m.prodi,
        jumlahDisetujui: sql<number>`coalesce(count(${c.id}) filter (where ${c.status} = 'Disetujui'), 0)::int`,
        jumlahDalamPeriode: sql<number>`coalesce(count(${c.id}) filter (where ${c.status} = 'Disetujui' and ${gte(c.dibuat, sejak)}), 0)::int`,
      })
      .from(m)
      .innerJoin(c, eq(c.matkul, m.slug))
      .where(eq(c.status, "Disetujui"))
      .groupBy(m.slug)
      .orderBy(
        desc(sql`count(${c.id}) filter (where ${c.status} = 'Disetujui')`),
        m.nama,
      ),
    conn
      .select({ total: sql<number>`coalesce(sum(${c.jumlahUnduhan}), 0)::int` })
      .from(c),
    conn.select({ n: count() }).from(ru).where(gte(ru.dibuat, sejak)),
    conn.select({ n: count() }).from(r),
    conn.select({ n: count() }).from(r).where(gte(r.dibuat, sejak)),
    conn.select({ status: l.status, n: count() }).from(l).groupBy(l.status),
    conn
      .select({ status: l.status, n: count() })
      .from(l)
      .where(gte(l.dibuat, sejak))
      .groupBy(l.status),
    conn
      .select({
        tanggal: sql<string>`to_char((${p.dibuat} at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(p)
      .where(gte(p.dibuat, sejak))
      .groupBy(sql`1`),
    conn
      .select({
        tanggal: sql<string>`to_char((${c.dibuat} at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(c)
      .where(gte(c.dibuat, sejak))
      .groupBy(sql`1`),
    conn
      .select({
        tanggal: sql<string>`to_char((${ru.dibuat} at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(ru)
      .where(gte(ru.dibuat, sejak))
      .groupBy(sql`1`),
    conn
      .select({
        tanggal: sql<string>`to_char((${l.dibuat} at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD')`,
        n: count(),
      })
      .from(l)
      .where(gte(l.dibuat, sejak))
      .groupBy(sql`1`),
  ]);

  const catatanTotal = initPetaStatus(STATUS_CATATAN);
  for (const row of statusCatatanTotalRows) catatanTotal[row.status] = row.n;
  const catatanPeriode = initPetaStatus(STATUS_CATATAN);
  for (const row of statusCatatanPeriodeRows) catatanPeriode[row.status] = row.n;

  const laporanTotal = initPetaStatus(STATUS_LAPORAN);
  for (const row of statusLaporanTotalRows) laporanTotal[row.status] = row.n;
  const laporanPeriode = initPetaStatus(STATUS_LAPORAN);
  for (const row of statusLaporanPeriodeRows) laporanPeriode[row.status] = row.n;

  const jumlah = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

  const catatanDisetujui = catatanTotal.Disetujui;
  const matkulDenganCatatan = catatanPerMatkulRows.length;

  // Bangun deret tren harian lengkap untuk jendela hari (zona waktu WIB)
  const mapPengguna = new Map(trenPenggunaRows.map((x) => [x.tanggal, x.n]));
  const mapCatatan = new Map(trenCatatanRows.map((x) => [x.tanggal, x.n]));
  const mapUnduhan = new Map(trenUnduhanRows.map((x) => [x.tanggal, x.n]));
  const mapLaporan = new Map(trenLaporanRows.map((x) => [x.tanggal, x.n]));

  const trenHarian: {
    tanggal: string;
    penggunaBaru: number;
    catatanBaru: number;
    unduhan: number;
    laporanBaru: number;
  }[] = [];

  for (let i = jendelaHari - 1; i >= 0; i--) {
    const t = new Date(sekarang.getTime() - i * HARI + WIB);
    const key = t.toISOString().slice(0, 10);
    trenHarian.push({
      tanggal: key,
      penggunaBaru: mapPengguna.get(key) ?? 0,
      catatanBaru: mapCatatan.get(key) ?? 0,
      unduhan: mapUnduhan.get(key) ?? 0,
      laporanBaru: mapLaporan.get(key) ?? 0,
    });
  }

  return {
    periode: {
      hari: jendelaHari,
      sejak: sejak.toISOString(),
      sampai: sekarang.toISOString(),
    },
    pengguna: {
      total: penggunaTotal?.n ?? 0,
      baruDalamPeriode: penggunaBaru?.n ?? 0,
    },
    catatanPerStatus: {
      total: { ...catatanTotal, semua: jumlah(catatanTotal) },
      dalamPeriode: { ...catatanPeriode, semua: jumlah(catatanPeriode) },
    },
    catatanPerMatkul: catatanPerMatkulRows,
    unduhan: {
      totalSepanjangWaktu: unduhanTotal?.total ?? 0,
      dalamPeriode: unduhanPeriode?.n ?? 0,
    },
    rating: {
      totalSepanjangWaktu: ratingTotal?.n ?? 0,
      dalamPeriode: ratingPeriode?.n ?? 0,
    },
    laporan: {
      total: { ...laporanTotal, semua: jumlah(laporanTotal) },
      dalamPeriode: { ...laporanPeriode, semua: jumlah(laporanPeriode) },
    },
    targetKonten: {
      catatanDisetujui,
      targetCatatan: TARGET_CATATAN_V1,
      persenCatatan: Math.min(100, Math.round((catatanDisetujui / TARGET_CATATAN_V1) * 100)),
      matkulDenganCatatan,
      targetMatkul: TARGET_MATKUL_V1,
      persenMatkul: Math.min(100, Math.round((matkulDenganCatatan / TARGET_MATKUL_V1) * 100)),
      tercapai: catatanDisetujui >= TARGET_CATATAN_V1 && matkulDenganCatatan >= TARGET_MATKUL_V1,
    },
    trenHarian,
  };
}

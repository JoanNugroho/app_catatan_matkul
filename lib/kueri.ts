import { and, asc, count, desc, eq, getTableColumns, inArray, ne, or, sql, sum, type SQL } from "drizzle-orm";
import type { Catatan, MataKuliah, Pengguna } from "./data";
import { db, schema } from "./db";
import { DAFTAR_BADGE, daftarBadgePengguna, hitungCapaianPengguna, tentukanBadgeLayak } from "./badge";
import { urlFoto } from "./format";
import type { TipeBerkas } from "./validasi";

/**
 * Data untuk halaman publik. Publik hanya melihat catatan Disetujui (AB-02), dan
 * email tidak pernah ikut (NF-15).
 *
 * Di Server Component, panggil dari komponen yang dibungkus <Suspense> (atau punya
 * loading.tsx), setelah `await connection()`. Tanpa itu database ikut dibuka saat
 * build, dan Next menolak halamannya karena driver database membaca jam.
 */

const { catatan: c, mataKuliah: m, pengguna: p, rating: r } = schema;

export type Penonton = { id: number; peran: "mahasiswa" | "admin" };
export type MatkulDenganJumlah = MataKuliah & { jumlahCatatan: number };
/** Baris daftar: tanpa isi lengkap, tetapi sudah membawa yang perlu ditampilkan dari matkul dan penulisnya. */
export type CatatanRingkas = Omit<Catatan, "isi"> & {
  matkulDetail: Pick<MataKuliah, "slug" | "kode" | "nama" | "prodi" | "dosen" | "warna" | "ikon">;
  penulisDetail: Pick<Pengguna, "username" | "nama" | "warna" | "foto">;
};
export type CatatanLengkap = CatatanRingkas &
  Pick<Catatan, "isi"> & {
    deskripsi: string;
    /** "" untuk catatan lama yang belum mencatatnya. */
    tahunAjaran: string;
    semester: number;
    jumlahUnduhan: number;
    /** null untuk catatan lama yang isinya blok teks. Lokasi berkas di penyimpanan sengaja tidak ikut. */
    berkas: { tipe: TipeBerkas; ukuran: number } | null;
  };

const TAMPIL = eq(c.status, "Disetujui");
export const tanggalJakarta = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

const kolomRingkas = {
  id: c.id,
  judul: c.judul,
  ringkasan: c.ringkasan,
  matkul: c.matkul,
  penulis: p.username,
  pertemuan: c.pertemuan,
  dibuat: c.dibuat,
  tag: c.tag,
  status: c.status,
  dibaca: c.dibaca,
  disukai: c.disukai,
  matkulDetail: { slug: m.slug, kode: m.kode, nama: m.nama, prodi: m.prodi, dosen: m.dosen, warna: m.warna, ikon: m.ikon },
  penulisDetail: { username: p.username, nama: p.nama, warna: p.warna, fotoDiubah: p.fotoDiubah },
};
const kolomPengguna = {
  username: p.username,
  nama: p.nama,
  prodi: p.prodi,
  angkatan: p.angkatan,
  kampus: p.kampus,
  bio: p.bio,
  warna: p.warna,
  dibuat: p.dibuat,
  fotoDiubah: p.fotoDiubah,
};

type Penulis = Pick<Pengguna, "username" | "nama" | "warna"> & { fotoDiubah: Date | null };
const siapTampil = <T extends { dibuat: Date; penulisDetail: Penulis }>({ dibuat, penulisDetail, ...r }: T) => {
  const { fotoDiubah, ...penulis } = penulisDetail;
  return { ...r, tanggal: tanggalJakarta(dibuat), penulisDetail: { ...penulis, foto: urlFoto(penulis.username, fotoDiubah) } };
};

async function pilihCatatan(syarat: SQL | undefined, urut: SQL[], batas?: number): Promise<CatatanRingkas[]> {
  const q = (await db())
    .select(kolomRingkas)
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .where(syarat)
    .orderBy(...urut);
  return (await (batas === undefined ? q : q.limit(batas))).map(siapTampil);
}

/** `angkatan` 0 berarti belum diisi. */
const kePengguna = ({
  dibuat,
  angkatan,
  fotoDiubah,
  ...r
}: Omit<Pengguna, "bergabung" | "angkatan" | "foto"> & { dibuat: Date; angkatan: number | null; fotoDiubah: Date | null }): Pengguna => ({
  ...r,
  angkatan: angkatan ?? 0,
  bergabung: tanggalJakarta(dibuat),
  foto: urlFoto(r.username, fotoDiubah),
});

/* ---------- Mata kuliah ---------- */

/** Hanya yang aktif (SKPL-F-19), beserta jumlah catatan yang disetujui (SKPL-F-09). */
async function pilihMatkul(urut: SQL[]) {
  return (await db())
    .select({ ...getTableColumns(m), jumlahCatatan: count(c.id) })
    .from(m)
    .leftJoin(c, and(eq(c.matkul, m.slug), TAMPIL))
    .where(eq(m.aktif, true))
    .groupBy(m.slug)
    .orderBy(...urut, asc(m.semester), asc(m.kode));
}

export async function semuaMatkul(): Promise<MatkulDenganJumlah[]> {
  return pilihMatkul([]);
}

export async function daftarSemester() {
  return (await db()).select().from(schema.semester).orderBy(asc(schema.semester.nomor));
}

/** Termasuk yang nonaktif, supaya halaman catatan lamanya tetap terbuka. */
export async function getMatkul(slug: string): Promise<MataKuliah | undefined> {
  return (await (await db()).select().from(m).where(eq(m.slug, slug)))[0];
}

/** Yang catatannya terbanyak lebih dulu (untuk rak di hero dan footer). Tanpa `n`, semuanya. */
export async function matkulPopuler(n?: number): Promise<MatkulDenganJumlah[]> {
  return (await pilihMatkul([desc(count(c.id))])).slice(0, n);
}

/* ---------- Catatan ---------- */

/** Yang belum disetujui hanya untuk penulisnya dan admin; yang dihapus hanya untuk admin. */
export async function getCatatan(id: string, penonton?: Penonton | null): Promise<CatatanLengkap | undefined> {
  const boleh =
    penonton?.peran === "admin"
      ? undefined
      : penonton
        ? or(TAMPIL, and(eq(c.penulis, penonton.id), ne(c.status, "Dihapus")))
        : TAMPIL;
  const [row] = await (await db())
    .select({
      ...kolomRingkas,
      isi: c.isi,
      deskripsi: c.deskripsi,
      tahunAjaran: c.tahunAjaran,
      semester: m.semester,
      jumlahUnduhan: c.jumlahUnduhan,
      tipeBerkas: c.tipeBerkas,
      ukuranByte: c.ukuranByte,
      adaBerkas: sql<boolean>`${c.pathBerkas} is not null`,
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .where(and(eq(c.id, id), boleh));
  if (!row) return;
  const { tipeBerkas, ukuranByte, adaBerkas, ...r } = siapTampil(row);
  return { ...r, berkas: adaBerkas && tipeBerkas ? { tipe: tipeBerkas, ukuran: ukuranByte ?? 0 } : null };
}

/** Data untuk form ubah (SKPL-F-07). Hanya untuk penulisnya sendiri, dan yang sudah dihapus tidak bisa diubah. */
export async function catatanUntukDiubah(id: string, penulisId: number) {
  const [row] = await (await db())
    .select({
      id: c.id,
      judul: c.judul,
      deskripsi: c.deskripsi,
      tahunAjaran: c.tahunAjaran,
      pertemuan: c.pertemuan,
      tag: c.tag,
      status: c.status,
      ukuranByte: c.ukuranByte,
      namaBerkasAsli: c.namaBerkasAsli,
      adaBerkas: sql<boolean>`${c.pathBerkas} is not null`,
      diperbarui: c.diperbarui,
      matkul: { slug: m.slug, kode: m.kode, nama: m.nama, semester: m.semester, prodi: m.prodi },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .where(and(eq(c.id, id), eq(c.penulis, penulisId), ne(c.status, "Dihapus")));
  return row;
}

/** Apakah pengguna ini sudah menandai catatannya bermanfaat (SKPL-F-14). */
export async function sudahMenilai(catatanId: string, penggunaId: number) {
  return (await (await db()).$count(r, and(eq(r.catatan, catatanId), eq(r.pengguna, penggunaId)))) > 0;
}

export async function catatanByMatkul(slug: string) {
  return pilihCatatan(and(eq(c.matkul, slug), TAMPIL), [asc(c.pertemuan), desc(c.dibuat)]);
}

export async function catatanByPenulis(username: string) {
  return pilihCatatan(and(eq(p.username, username), TAMPIL), [desc(c.dibuat)]);
}

export async function catatanTerbaru(n = 5) {
  return pilihCatatan(TAMPIL, [desc(c.dibuat)], n);
}

export async function catatanTerpopuler(n = 3) {
  return pilihCatatan(TAMPIL, [desc(c.disukai), desc(c.dibuat)], n);
}

/* ---------- Pengguna ---------- */

export async function getPengguna(username: string): Promise<Pengguna | undefined> {
  const [row] = await (await db()).select(kolomPengguna).from(p).where(eq(p.username, username));
  return row && kePengguna(row);
}

const kolomStat = {
  jumlah: count(c.id),
  dibaca: sum(c.dibaca).mapWith(Number),
  disukai: sum(c.disukai).mapWith(Number),
  matkul: sql<string[] | null>`array_agg(distinct ${c.matkul}) filter (where ${c.matkul} is not null)`,
};
type BarisStat = { jumlah: number; dibaca: number | null; disukai: number | null; matkul: string[] | null };

// hanya catatan Disetujui yang dihitung (AB-13), jadi `terverifikasi` selalu sama dengan `jumlah`
const keStat = (r: BarisStat) => ({
  jumlah: r.jumlah,
  terverifikasi: r.jumlah,
  persenVerif: r.jumlah ? 100 : 0,
  dibaca: r.dibaca ?? 0,
  disukai: r.disukai ?? 0,
  matkul: r.matkul ?? [],
});

export async function statistikPengguna(username: string) {
  const [row] = await (await db())
    .select(kolomStat)
    .from(c)
    .innerJoin(p, eq(p.id, c.penulis))
    .where(and(eq(p.username, username), TAMPIL));
  return keStat(row);
}

/**
 * Semua badge beserta capaiannya (SKPL-F-22). Yang targetnya sudah tercapai dianggap didapat walau
 * pemberiannya di database baru jalan saat catatan berikutnya dimoderasi.
 */
export async function badgeProfil(username: string) {
  const conn = await db();
  const [u] = await conn.select({ id: p.id }).from(p).where(eq(p.username, username));
  if (!u) return [];
  const [punya, capaian] = await Promise.all([daftarBadgePengguna(conn, u.id), hitungCapaianPengguna(conn, u.id)]);
  const kode = new Set([...punya.map((b) => b.kode), ...tentukanBadgeLayak(capaian)]);
  const nilai = { catatan: capaian.catatanDisetujui, rating: capaian.ratingDiterima, unduhan: capaian.unduhanDiterima };
  return DAFTAR_BADGE.map(({ kode: k, nama, syarat, metrik, target }) => ({
    kode: k,
    nama,
    syarat,
    metrik,
    target,
    capaian: Math.min(nilai[metrik], target),
    didapat: kode.has(k),
  }));
}
export type BadgeProfil = Awaited<ReturnType<typeof badgeProfil>>[number];

/** Hanya pengguna yang punya catatan disetujui. Tanpa `n`, semuanya. */
export async function kontributorTeratas(n?: number) {
  const q = (await db())
    .select({ akun: kolomPengguna, stat: kolomStat, namaMatkul: sql<string[]>`array_agg(distinct ${m.nama})` })
    .from(p)
    .innerJoin(c, and(eq(c.penulis, p.id), TAMPIL))
    .innerJoin(m, eq(m.slug, c.matkul))
    .groupBy(p.id)
    .orderBy(desc(sum(c.disukai)), desc(count(c.id)), asc(p.username));
  const rows = await (n === undefined ? q : q.limit(n));
  return rows.map((r) => ({ ...kePengguna(r.akun), stat: keStat(r.stat), namaMatkul: r.namaMatkul }));
}

export async function kontributorMatkul(slug: string): Promise<Pengguna[]> {
  const conn = await db();
  const penulis = conn.select({ id: c.penulis }).from(c).where(and(eq(c.matkul, slug), TAMPIL));
  return (await conn.select(kolomPengguna).from(p).where(inArray(p.id, penulis)).orderBy(asc(p.nama))).map(kePengguna);
}

export async function ringkasanSitus() {
  const conn = await db();
  const [[isi], [mk]] = await Promise.all([
    conn
      .select({ catatan: count(), kontributor: sql<number>`count(distinct ${c.penulis})`.mapWith(Number), dibaca: sum(c.dibaca).mapWith(Number) })
      .from(c)
      .where(TAMPIL),
    conn.select({ matkul: count() }).from(m).where(eq(m.aktif, true)),
  ]);
  return { catatan: isi.catatan, matkul: mk.matkul, kontributor: isi.kontributor, dibaca: isi.dibaca ?? 0 };
}

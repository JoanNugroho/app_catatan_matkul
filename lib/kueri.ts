import { and, asc, count, desc, eq, inArray, ne, or, sql, sum, type SQL } from "drizzle-orm";
import type { Catatan, MataKuliah, Pengguna } from "./data";
import { db, schema } from "./db";
import { urlFoto } from "./profil";

/**
 * Pengganti fungsi baca di lib/data.ts: nama dan bentuk hasilnya sama, tetapi
 * dari database dan async. Publik hanya melihat catatan Disetujui (AB-02), dan
 * email tidak pernah ikut (NF-15).
 *
 * Di Server Component, panggil dari komponen yang dibungkus <Suspense> karena
 * `cacheComponents` aktif dan data ini dibaca saat ada permintaan.
 */

const { catatan: c, mataKuliah: m, pengguna: p } = schema;

export type Penonton = { id: number; peran: "mahasiswa" | "admin" };

const TAMPIL = eq(c.status, "Disetujui");
const tanggalJakarta = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

const kolomCatatan = {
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
  isi: c.isi,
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

const keCatatan = ({ dibuat, ...r }: Omit<Catatan, "tanggal"> & { dibuat: Date }): Catatan => ({
  ...r,
  tanggal: tanggalJakarta(dibuat),
});

async function pilihCatatan(syarat: SQL | undefined, urut: SQL[] = [], batas?: number): Promise<Catatan[]> {
  const q = (await db()).select(kolomCatatan).from(c).innerJoin(p, eq(p.id, c.penulis)).where(syarat).orderBy(...urut);
  return (await (batas === undefined ? q : q.limit(batas))).map(keCatatan);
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

/** Hanya yang aktif (SKPL-F-19). */
export async function semuaMatkul(): Promise<MataKuliah[]> {
  return (await db()).select().from(m).where(eq(m.aktif, true)).orderBy(asc(m.semester), asc(m.kode));
}

/** Termasuk yang nonaktif, supaya halaman catatan lamanya tetap terbuka. */
export async function getMatkul(slug: string): Promise<MataKuliah | undefined> {
  return (await (await db()).select().from(m).where(eq(m.slug, slug)))[0];
}

/** Matkul dengan catatan terbanyak (untuk rak di hero dan footer). */
export async function matkulPopuler(n: number): Promise<MataKuliah[]> {
  const rows = await (await db())
    .select({ matkul: m })
    .from(m)
    .leftJoin(c, and(eq(c.matkul, m.slug), TAMPIL))
    .where(eq(m.aktif, true))
    .groupBy(m.slug)
    .orderBy(desc(count(c.id)), asc(m.semester), asc(m.kode))
    .limit(n);
  return rows.map((r) => r.matkul);
}

/* ---------- Catatan ---------- */

/** Yang belum disetujui hanya untuk penulisnya dan admin; yang dihapus hanya untuk admin. */
export async function getCatatan(id: string, penonton?: Penonton | null): Promise<Catatan | undefined> {
  const boleh =
    penonton?.peran === "admin"
      ? undefined
      : penonton
        ? or(TAMPIL, and(eq(c.penulis, penonton.id), ne(c.status, "Dihapus")))
        : TAMPIL;
  return (await pilihCatatan(and(eq(c.id, id), boleh)))[0];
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

/** Hanya pengguna yang punya catatan disetujui. */
export async function kontributorTeratas(n = 4) {
  const rows = await (await db())
    .select({ akun: kolomPengguna, stat: kolomStat })
    .from(p)
    .innerJoin(c, and(eq(c.penulis, p.id), TAMPIL))
    .groupBy(p.id)
    .orderBy(desc(sum(c.disukai)), desc(count(c.id)), asc(p.username))
    .limit(n);
  return rows.map((r) => ({ ...kePengguna(r.akun), stat: keStat(r.stat) }));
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

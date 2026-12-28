import { randomBytes } from "node:crypto";
import { and, eq, isNotNull, lt } from "drizzle-orm";
import { hapusBerkas } from "./berkas";
import { db, schema, type Db } from "./db";
import { GalatAturan } from "./galat";
import { slugify, type DataCatatan, type STATUS_CATATAN } from "./validasi";

const { catatan: c, mataKuliah: m, pengguna: p } = schema;

/** AB-05: hanya akun dengan email terverifikasi yang boleh mengunggah. */
export async function pastikanTerverifikasi(conn: Db, penggunaId: number) {
  const [akun] = await conn.select({ terverifikasi: p.emailTerverifikasi }).from(p).where(eq(p.id, penggunaId));
  if (!akun?.terverifikasi) {
    throw new GalatAturan(403, "Verifikasi emailmu dulu sebelum mengirim catatan. Buka tautan yang kami kirim ke emailmu.");
  }
}

/** Mata kuliah harus terdaftar dan masih aktif (AB-04, AB-12). */
export async function pastikanMatkulAktif(conn: Db, slug: string) {
  const [mk] = await conn.select({ aktif: m.aktif }).from(m).where(eq(m.slug, slug));
  if (mk?.aktif) return;
  const pesan = mk
    ? "Mata kuliah ini sudah tidak aktif. Pilih mata kuliah lain."
    : "Mata kuliah tidak ditemukan. Pilih dari daftar.";
  throw new GalatAturan(400, "Data tidak valid.", { matkul: pesan });
}

/** Yang belum disetujui hanya untuk admin dan penulisnya; yang dihapus hanya untuk admin. */
export function bolehLihat(
  catatan: { status: (typeof STATUS_CATATAN)[number]; penulis: number },
  u: { id: number; peran: string } | null,
) {
  if (catatan.status === "Disetujui" || u?.peran === "admin") return true;
  return catatan.status !== "Dihapus" && u?.id === catatan.penulis;
}

/** Kirim catatan baru; berstatus Menunggu sampai disetujui admin (AB-02). */
export async function buatCatatan(penulisId: number, d: DataCatatan) {
  const conn = await db();
  await pastikanTerverifikasi(conn, penulisId);
  await pastikanMatkulAktif(conn, d.matkul);
  const paragraf = d.isi.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  const [row] = await conn
    .insert(c)
    .values({
      id: `${slugify(d.judul) || "catatan"}-${randomBytes(3).toString("hex")}`,
      judul: d.judul,
      ringkasan: paragraf[0].slice(0, 160),
      matkul: d.matkul,
      penulis: penulisId,
      pertemuan: d.pertemuan,
      tag: d.tag,
      isi: paragraf.map((teks) => ({ t: "p" as const, teks })),
    })
    .returning({ id: c.id, status: c.status });
  return row;
}

/** Hapus permanen berkas catatan yang sudah 30 hari berstatus Dihapus (SKPL 7.3). */
export async function bersihkanBerkasTerhapus(sekarang = new Date()) {
  const conn = await db();
  const batas = new Date(sekarang.getTime() - 30 * 24 * 60 * 60_000);
  const rows = await conn
    .select({ id: c.id, pathBerkas: c.pathBerkas })
    .from(c)
    .where(and(eq(c.status, "Dihapus"), isNotNull(c.pathBerkas), lt(c.diperbarui, batas)));
  for (const { id, pathBerkas } of rows) {
    await hapusBerkas(pathBerkas);
    await conn.update(c).set({ pathBerkas: null }).where(eq(c.id, id));
  }
  return rows.length;
}

import { and, eq, isNotNull, lt } from "drizzle-orm";
import { hapusBerkas } from "./berkas";
import { db, schema, type Db } from "./db";
import { wajibVerifikasi } from "./email";
import { GalatAturan, tidakDitemukan } from "./galat";
import { PESAN_ISIAN, type STATUS_CATATAN } from "./validasi";

const { catatan: c, mataKuliah: m, pengguna: p } = schema;

/** AB-05: hanya akun dengan email terverifikasi yang boleh mengunggah, selama server bisa mengirim email. */
export async function pastikanTerverifikasi(conn: Db, penggunaId: number) {
  if (!wajibVerifikasi()) return;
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
  throw new GalatAturan(400, PESAN_ISIAN, { matkul: pesan });
}

/** Yang belum disetujui hanya untuk admin dan penulisnya; yang dihapus hanya untuk admin. */
export function bolehLihat(
  catatan: { status: (typeof STATUS_CATATAN)[number]; penulis: number },
  u: { id: number; peran: string } | null,
) {
  if (catatan.status === "Disetujui" || u?.peran === "admin") return true;
  return catatan.status !== "Dihapus" && u?.id === catatan.penulis;
}

/** Simpan unggahan baru; berstatus Menunggu sampai disetujui admin (AB-02). Pemanggil sudah memvalidasi pernyataannya (AB-01). */
export async function simpanCatatanBaru(
  conn: Db,
  isi: Omit<typeof c.$inferInsert, "status" | "pernyataanKaryaSendiri">,
) {
  const [row] = await conn
    .insert(c)
    .values({ ...isi, status: "Menunggu", pernyataanKaryaSendiri: true })
    .returning({ id: c.id, status: c.status, tipeBerkas: c.tipeBerkas, ukuranByte: c.ukuranByte });
  return row;
}

/**
 * Kunci baris catatan sampai transaksi selesai, supaya aksi yang datang bersamaan bergiliran.
 * Yang tidak boleh melihatnya mendapat 404, sama seperti catatan yang tidak ada (AB-02).
 */
export async function kunciCatatanTerlihat(tx: Db, catatanId: string, penggunaId: number) {
  const [akun] = await tx.select({ id: p.id, peran: p.peran }).from(p).where(eq(p.id, penggunaId));
  const [row] = await tx
    .select({ id: c.id, judul: c.judul, penulis: c.penulis, status: c.status })
    .from(c)
    .where(eq(c.id, catatanId))
    .for("update");
  if (!row || !bolehLihat(row, akun ?? null)) throw tidakDitemukan("Catatan");
  return row;
}

/** SKPL 8.1: Dihapus adalah status akhir, juga untuk admin. */
export function pastikanBelumDihapus(status: (typeof STATUS_CATATAN)[number]) {
  if (status !== "Dihapus") return;
  throw new GalatAturan(409, "Catatan ini sudah dihapus, jadi tidak bisa diubah lagi. Kalau masih diperlukan, unggah sebagai catatan baru.");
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

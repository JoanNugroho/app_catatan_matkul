import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "./db";
import { GalatAturan } from "./galat";
import { slugify, type DataCatatan } from "./validasi";

const { catatan: c, mataKuliah: m, pengguna: p } = schema;

/** Kirim catatan baru; berstatus Menunggu sampai disetujui admin (AB-02), hanya untuk akun terverifikasi (AB-05). */
export async function buatCatatan(penulisId: number, d: DataCatatan) {
  const conn = await db();
  const [akun] = await conn.select({ terverifikasi: p.emailTerverifikasi }).from(p).where(eq(p.id, penulisId));
  if (!akun?.terverifikasi) {
    throw new GalatAturan(403, "Verifikasi emailmu dulu sebelum mengirim catatan. Buka tautan yang kami kirim ke emailmu.");
  }
  const [mk] = await conn.select({ aktif: m.aktif }).from(m).where(eq(m.slug, d.matkul));
  if (!mk?.aktif) {
    const pesan = mk
      ? "Mata kuliah ini sudah tidak aktif. Pilih mata kuliah lain."
      : "Mata kuliah tidak ditemukan. Pilih dari daftar.";
    throw new GalatAturan(400, "Data tidak valid.", { matkul: pesan });
  }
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

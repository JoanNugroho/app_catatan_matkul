import { and, count, desc, eq, gt } from "drizzle-orm";
import { db, schema, type Db } from "./db";
import { emailAktif, kirimEmail, tautan } from "./email";
import type { JENIS_NOTIFIKASI } from "./validasi";

const { notifikasi: n, pengguna: p } = schema;

export type NotifikasiBaru = {
  pengguna: number;
  jenis: (typeof JENIS_NOTIFIKASI)[number];
  pesan: string;
  catatan?: string;
};

/** Terima `tx` supaya notifikasi ikut batal kalau aksinya batal (SKPL-F-20). */
export async function kirimNotifikasi(tx: Db, daftar: NotifikasiBaru[]) {
  if (daftar.length) await tx.insert(n).values(daftar);
}

/**
 * Kirim notifikasi yang belum diemailkan. Panggil lewat `after()` setelah aksinya
 * selesai; ditandai dulu baru dikirim, jadi tidak pernah terkirim dua kali.
 */
export async function emailkanNotifikasi() {
  if (!emailAktif()) return;
  const conn = await db();
  const sejamLalu = new Date(Date.now() - 60 * 60_000); // yang lama tidak dikirim saat SMTP baru diaktifkan
  const rows = await conn
    .update(n)
    .set({ diemail: true })
    .from(p)
    .where(and(eq(p.id, n.pengguna), eq(n.diemail, false), gt(n.dibuat, sejamLalu), eq(p.emailTerverifikasi, true)))
    .returning({ ke: p.email, pesan: n.pesan });
  for (const { ke, pesan } of rows) {
    await kirimEmail({ ke, judul: "Pemberitahuan CatatanMatkul", teks: `${pesan}\n\n${tautan("/")}` });
  }
}

export async function daftarNotifikasi(penggunaId: number, batas = 50) {
  const conn = await db();
  const [daftar, [{ belumDibaca }]] = await Promise.all([
    conn
      .select({ id: n.id, jenis: n.jenis, pesan: n.pesan, catatan: n.catatan, sudahDibaca: n.sudahDibaca, dibuat: n.dibuat })
      .from(n)
      .where(eq(n.pengguna, penggunaId))
      .orderBy(desc(n.id))
      .limit(batas),
    conn.select({ belumDibaca: count() }).from(n).where(and(eq(n.pengguna, penggunaId), eq(n.sudahDibaca, false))),
  ]);
  return { belumDibaca, daftar };
}

/** Tanpa `id`: tandai semua milik pengguna ini. Kembalikan jumlah baris yang cocok. */
export async function tandaiDibaca(penggunaId: number, id?: number) {
  const rows = await (await db())
    .update(n)
    .set({ sudahDibaca: true })
    .where(and(eq(n.pengguna, penggunaId), id === undefined ? eq(n.sudahDibaca, false) : eq(n.id, id)))
    .returning({ id: n.id });
  return rows.length;
}

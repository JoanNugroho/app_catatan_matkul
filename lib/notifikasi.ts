import { and, count, desc, eq } from "drizzle-orm";
import { db, schema, type Db } from "./db";
import type { JENIS_NOTIFIKASI } from "./validasi";

const n = schema.notifikasi;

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

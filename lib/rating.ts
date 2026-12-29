import { and, count, eq } from "drizzle-orm";
import { evaluasiBadgePengguna } from "./badge";
import { kunciCatatanTerlihat } from "./catatan";
import { db, schema, type Db } from "./db";
import { GalatAturan, galatDb } from "./galat";

const { catatan: c, rating: r } = schema;

/** Panggil hanya setelah baris catatannya dikunci di transaksi yang sama. */
async function hitungUlang(tx: Db, catatanId: string) {
  const [{ total }] = await tx.select({ total: count() }).from(r).where(eq(r.catatan, catatanId));
  await tx.update(c).set({ disukai: total }).where(eq(c.id, catatanId));
  return total;
}

/** Rating "Bermanfaat" (SKPL-F-14, AB-07). Mengembalikan jumlah rating terbaru. */
export async function beriRating(penggunaId: number, catatanId: string) {
  const conn = await db();
  try {
    const { total, penulis } = await conn.transaction(async (tx) => {
      const cat = await kunciCatatanTerlihat(tx, catatanId, penggunaId);
      if (cat.status !== "Disetujui") throw new GalatAturan(400, "Hanya catatan yang sudah disetujui yang dapat diberi rating.");
      if (cat.penulis === penggunaId) throw new GalatAturan(403, "Kamu tidak dapat memberi rating pada catatanmu sendiri.");
      await tx.insert(r).values({ pengguna: penggunaId, catatan: catatanId });
      return { total: await hitungUlang(tx, catatanId), penulis: cat.penulis };
    });
    await evaluasiBadgePengguna(conn, penulis).catch(() => {});
    return total;
  } catch (e) {
    if (galatDb(e).kode === "23505") throw new GalatAturan(409, "Kamu sudah memberi rating bermanfaat pada catatan ini.");
    throw e;
  }
}

/** Batalkan rating milik sendiri (SKPL-F-14). Mengembalikan jumlah rating terbaru. */
export async function batalRating(penggunaId: number, catatanId: string) {
  return (await db()).transaction(async (tx) => {
    await kunciCatatanTerlihat(tx, catatanId, penggunaId);
    await tx.delete(r).where(and(eq(r.catatan, catatanId), eq(r.pengguna, penggunaId)));
    return hitungUlang(tx, catatanId);
  });
}

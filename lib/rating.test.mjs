import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";

const { beriRating, batalRating } = await import("./rating.ts");
let u;
before(async () => (u = await siapkanDb()));
const angka = async (id) => {
  const [c] = await u.db.select({ d: u.schema.catatan.disukai }).from(u.schema.catatan).where(eq(u.schema.catatan.id, id));
  const baris = await u.db.select().from(u.schema.rating).where(eq(u.schema.rating.catatan, id));
  return [c.d, baris.length];
};

test("beri dan batal mengembalikan jumlah terbaru yang sama dengan disukai (SKPL-F-14)", async () => {
  const id = await u.catat({ disukai: 40 });
  assert.equal(await beriRating(u.id.mhs2, id), 1);
  assert.equal(await beriRating(u.id.mhs3, id), 2);
  assert.deepEqual(await angka(id), [2, 2]);
  assert.equal(await batalRating(u.id.mhs2, id), 1);
  assert.equal(await batalRating(u.id.mhs2, id), 1);
  assert.deepEqual(await angka(id), [1, 1]);
});

test("satu rating per pengguna dan tidak untuk catatan sendiri (AB-07)", async () => {
  const id = await u.catat();
  await beriRating(u.id.mhs2, id);
  await assert.rejects(beriRating(u.id.mhs2, id), { status: 409, message: /sudah memberi rating/ });
  await assert.rejects(beriRating(u.id.mhs1, id), { status: 403 });
  assert.deepEqual(await angka(id), [1, 1]);
});

test("catatan yang tidak boleh dilihat dijawab 404 (AB-02)", async () => {
  await assert.rejects(beriRating(u.id.mhs2, "tidak-ada"), { status: 404 });
  await assert.rejects(batalRating(u.id.mhs2, "tidak-ada"), { status: 404 });
  for (const status of ["Menunggu", "Ditolak", "Disembunyikan", "Dihapus"]) {
    const id = await u.catat({ status });
    await assert.rejects(beriRating(u.id.mhs2, id), { status: 404 }, status);
    await assert.rejects(batalRating(u.id.mhs2, id), { status: 404 }, status);
  }
});

test("penulis dan admin pada catatan yang belum disetujui mendapat penjelasan", async () => {
  const id = await u.catat({ status: "Menunggu" });
  for (const siapa of ["mhs1", "admin"])
    await assert.rejects(beriRating(u.id[siapa], id), { status: 400, message: /sudah disetujui/ });
});

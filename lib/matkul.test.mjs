import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { periksa, SKEMA_UBAH_MATKUL } from "./validasi.ts";

const k = await import("./kueri.ts");
const { buatCatatan } = await import("./catatan.ts");
let u;
before(async () => (u = await siapkanDb()));
const isian = { matkul: "basis-data", judul: "Normalisasi", pertemuan: 3, isi: "Paragraf satu.\n\nParagraf dua.", tag: ["SQL"] };

test("aktif harus benar/salah", () => {
  assert.deepEqual(periksa(SKEMA_UBAH_MATKUL, { aktif: false }, true).data, { aktif: false });
  assert.ok(!periksa(SKEMA_UBAH_MATKUL, { aktif: "tidak" }, true).ok);
});

test("catatan baru berstatus Menunggu", async () => {
  const r = await buatCatatan(u.id.mhs1, isian);
  assert.equal(r.status, "Menunggu");
  const c = await k.getCatatan(r.id, { id: u.id.mhs1, peran: "mahasiswa" });
  assert.equal(c.ringkasan, "Paragraf satu.");
  assert.equal(c.isi.length, 2);
});

test("matkul nonaktif hilang dari daftar, halamannya tetap bisa dibuka, tidak bisa diisi (SKPL-F-19)", async () => {
  const m = u.schema.mataKuliah;
  await u.db.update(m).set({ aktif: false }).where(eq(m.slug, "basis-data"));
  assert.deepEqual(await k.semuaMatkul(), []);
  assert.deepEqual(await k.matkulPopuler(3), []);
  assert.equal((await k.ringkasanSitus()).matkul, 0);
  assert.equal((await k.getMatkul("basis-data")).nama, "Basis Data");
  await assert.rejects(buatCatatan(u.id.mhs1, isian), (e) => e.status === 400 && /tidak aktif/.test(e.galat.matkul));
  await assert.rejects(buatCatatan(u.id.mhs1, { ...isian, matkul: "tidak-ada" }), (e) => /tidak ditemukan/.test(e.galat.matkul));
});

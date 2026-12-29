import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { hashSandi } from "./sandi.ts";
import { periksa, SKEMA } from "./validasi.ts";

const { cariPengguna, aturPengguna } = await import("./pengguna.ts");
const { cariSesi, simpanSesi } = await import("./sesi.ts");
const { masukAkun } = await import("./akun.ts");
let u, p;
before(async () => {
  u = await siapkanDb();
  p = u.schema.pengguna;
  await u.db.update(p).set({ sandiHash: await hashSandi("benar123") });
  await u.db.insert(p).values(
    Array.from({ length: 20 }, (_, i) => ({ username: `isi${i}`, email: `isi${i}@uji.id`, nama: `Isi ${i}`, sandiHash: "" })),
  );
});

test("cari di nama, username, atau email, tidak peka huruf besar", async () => {
  for (const q of ["NAMA MHS3", "mhs3", "MHS3@uji"]) {
    const r = await cariPengguna(q, 1);
    assert.deepEqual(r.daftar.map((x) => x.username), ["mhs3"], q);
  }
  assert.ok(!("sandiHash" in (await cariPengguna("mhs3", 1)).daftar[0]));
});

test("20 per halaman", async () => {
  const [a, b] = [await cariPengguna("", 1), await cariPengguna("", 2)];
  assert.deepEqual([a.total, a.daftar.length, b.daftar.length], [26, 20, 6]);
  assert.equal(new Set([...a.daftar, ...b.daftar].map((x) => x.id)).size, 26);
});

test("% dan _ dicari apa adanya", async () => {
  for (const q of ["%", "_", "\\"]) assert.equal((await cariPengguna(q, 1)).total, 0, q);
});

test("akun nonaktif: sesinya mati dan tidak bisa masuk; bisa diaktifkan lagi", async () => {
  const sesi = await simpanSesi(u.id.mhs1);
  await aturPengguna(u.id.admin, "mhs1", { aktif: false });
  assert.equal(await cariSesi(sesi), null);
  await assert.rejects(masukAkun("mhs1@uji.id", "benar123"), { status: 403, message: /dinonaktifkan/ });
  await assert.rejects(masukAkun("mhs1@uji.id", "salah123"), { status: 401 });
  await aturPengguna(u.id.admin, "mhs1", { aktif: true });
  assert.equal(await cariSesi(sesi), null, "sesi lama tidak hidup lagi");
  assert.ok(await masukAkun("mhs1@uji.id", "benar123"));
});

test("beri dan cabut admin langsung berlaku di sesi yang jalan", async () => {
  const sesi = await simpanSesi(u.id.mhs2);
  await aturPengguna(u.id.admin, "mhs2", { peran: "admin" });
  assert.equal((await cariSesi(sesi)).peran, "admin");
  await aturPengguna(u.id.admin, "mhs2", { peran: "mahasiswa" });
  assert.equal((await cariSesi(sesi)).peran, "mahasiswa");
});

test("admin tidak bisa mengubah dirinya sendiri; pengguna tak dikenal 404", async () => {
  await assert.rejects(aturPengguna(u.id.admin, "admin", { peran: "mahasiswa" }), { status: 409 });
  await assert.rejects(aturPengguna(u.id.admin, "admin", { aktif: false }), { status: 409 });
  await assert.rejects(aturPengguna(u.id.admin, "siapa", { aktif: false }), { status: 404 });
  const [a] = await u.db.select().from(p).where(eq(p.username, "admin"));
  assert.deepEqual([a.peran, a.aktif], ["admin", true]);
});

test("skema: hanya aktif dan peran", () => {
  assert.deepEqual(periksa(SKEMA.aturPengguna, { aktif: false, email: "x" }, true).data, { aktif: false });
  assert.ok(!periksa(SKEMA.aturPengguna, { peran: "dewa" }, true).ok);
});

test("pelaku yang bukan admin aktif lagi ditolak, tanpa perubahan (F-18)", async () => {
  // keadaan saat admin lain mencabutnya lebih dulu, sesudah perannya dicek di route
  await assert.rejects(aturPengguna(u.id.mhs3, "admin", { peran: "mahasiswa" }), { status: 403 });
  await u.db.update(p).set({ peran: "admin", aktif: false }).where(eq(p.username, "mhs4"));
  await assert.rejects(aturPengguna(u.id.mhs4, "admin", { aktif: false }), { status: 403 });
  const [a] = await u.db.select().from(p).where(eq(p.username, "admin"));
  assert.deepEqual([a.peran, a.aktif], ["admin", true]);
});

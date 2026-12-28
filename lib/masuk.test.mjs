import { before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { hashSandi } from "./sandi.ts";

const { masukAkun } = await import("./akun.ts");
const { simpanSesi, cariSesi, buangSesi } = await import("./sesi.ts");
const MENIT = 60_000;
const HARI = 24 * 60 * MENIT;
let u, p, s, hash;
before(async () => {
  u = await siapkanDb();
  p = u.schema.pengguna;
  s = u.schema.sesi;
  hash = await hashSandi("benar123");
});
beforeEach(() => u.db.update(p).set({ sandiHash: hash, gagalMasuk: 0, terkunciSampai: null }));

const akun = async () => (await u.db.select().from(p).where(eq(p.username, "mhs1")))[0];
const salah = () => masukAkun("mhs1@uji.id", "salah123").catch((e) => e.status);

test("lima kali gagal berturut-turut mengunci 15 menit, sandi benar pun ditolak", async () => {
  const status = [];
  for (let i = 0; i < 5; i++) status.push(await salah());
  assert.deepEqual(status, [401, 401, 401, 401, 429]);
  const sisa = (await akun()).terkunciSampai - Date.now();
  assert.ok(sisa > 14 * MENIT && sisa <= 15 * MENIT);
  await assert.rejects(masukAkun("mhs1@uji.id", "benar123"), { status: 429, message: /15 menit/ });
});

test("setelah 15 menit bisa masuk lagi", async () => {
  await u.db.update(p).set({ terkunciSampai: new Date(Date.now() - 1) });
  assert.equal((await masukAkun("mhs1@uji.id", "benar123")).username, "mhs1");
  assert.equal((await akun()).terkunciSampai, null);
});

test("berhasil masuk mengembalikan hitungan ke nol", async () => {
  for (let i = 0; i < 4; i++) await salah();
  await masukAkun("mhs1@uji.id", "benar123");
  assert.equal(await salah(), 401);
});

test("tebakan paralel tidak menembus kunci", async () => {
  const hasil = await Promise.all(Array.from({ length: 10 }, salah));
  assert.equal(hasil.filter((x) => x === 401).length, 4);
  await assert.rejects(masukAkun("mhs1@uji.id", "benar123"), { status: 429 });
});

test("email tak dikenal dan akun contoh tanpa sandi: 401 yang sama", async () => {
  await assert.rejects(masukAkun("x@uji.id", "benar123"), { status: 401, message: "Email atau sandi salah." });
  await u.db.update(p).set({ sandiHash: "" }).where(eq(p.username, "mhs2"));
  await assert.rejects(masukAkun("mhs2@uji.id", ""), { status: 401, message: "Email atau sandi salah." });
});

test("sesi berakhir setelah 7 hari tidak aktif, dan diperpanjang saat dipakai", async () => {
  const token = await simpanSesi(u.id.mhs1);
  assert.equal((await cariSesi(token)).username, "mhs1");
  await u.db.update(s).set({ kedaluwarsa: new Date(Date.now() + 2 * HARI) });
  assert.ok(await cariSesi(token));
  const [{ kedaluwarsa }] = await u.db.select().from(s);
  assert.ok(kedaluwarsa - Date.now() > 6.9 * HARI);
  await u.db.update(s).set({ kedaluwarsa: new Date(Date.now() - 1) });
  assert.equal(await cariSesi(token), null);
});

test("keluar hanya menghapus sesi perangkat itu", async () => {
  const [a, b] = [await simpanSesi(u.id.mhs1), await simpanSesi(u.id.mhs1)];
  await buangSesi(a);
  assert.equal(await cariSesi(a), null);
  assert.ok(await cariSesi(b));
});

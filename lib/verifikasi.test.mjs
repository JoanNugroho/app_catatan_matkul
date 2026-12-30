import { afterEach, before, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";

process.env.ADMIN_EMAILS = "ketua@uji.id";
delete process.env.SMTP_URL;
const v = await import("./verifikasi.ts");
const { daftarAkun, masukAkun } = await import("./akun.ts");
const { pastikanTerverifikasi } = await import("./catatan.ts");
const { cariSesi, simpanSesi } = await import("./sesi.ts");
const MENIT = 60_000;
let u, p, t, log;
before(async () => {
  u = await siapkanDb();
  p = u.schema.pengguna;
  t = u.schema.tokenEmail;
});
beforeEach(() => (log = mock.method(console, "info", () => {})));
afterEach(() => mock.restoreAll());

/** Token dari tautan terakhir yang dicetak ke terminal (SMTP kosong). */
const tokenTerakhir = () => log.mock.calls.at(-1).arguments.join(" ").match(/token=([\w-]+)/)[1];
let n = 0;
const daftar = (email) =>
  daftarAkun({ username: `baru${++n}`, nama: "Akun Baru", email, password: "abcd1234", prodi: "TI", angkatan: 2024, setujuSk: true });
const akun = async (id) => (await u.db.select().from(p).where(eq(p.id, id)))[0];
const geser = (id, ubah) => u.db.update(t).set(ubah).where(eq(t.pengguna, id));

test("akun baru belum terverifikasi, tautan 24 jam memverifikasinya", async () => {
  const { id } = await daftar("a@uji.id");
  assert.equal((await akun(id)).emailTerverifikasi, false);
  await v.mintaVerifikasi(id);
  const token = tokenTerakhir();
  const [row] = await u.db.select().from(t).where(eq(t.pengguna, id));
  assert.ok(!JSON.stringify(row).includes(token), "token tidak disimpan mentah");
  const jam = (row.kedaluwarsa - Date.now()) / (60 * MENIT);
  assert.ok(jam > 23.9 && jam <= 24);
  assert.equal(await v.verifikasiEmail(token), true);
  assert.equal((await akun(id)).emailTerverifikasi, true);
  assert.equal(await v.verifikasiEmail(token), true, "dibuka dua kali (mis. oleh pemindai email) tetap berhasil");
  await assert.rejects(v.mintaVerifikasi(id), { status: 409 });
});

test("tautan kedaluwarsa atau asal ditolak", async () => {
  const { id } = await daftar("b@uji.id");
  await v.mintaVerifikasi(id);
  await geser(id, { kedaluwarsa: new Date(Date.now() - 1) });
  assert.equal(await v.verifikasiEmail(tokenTerakhir()), false);
  assert.equal(await v.verifikasiEmail("asal"), false);
  assert.equal((await akun(id)).emailTerverifikasi, false);
});

test("kirim ulang dibatasi satu kali per menit, tautan lama hangus", async () => {
  const { id } = await daftar("c@uji.id");
  await v.mintaVerifikasi(id);
  const lama = tokenTerakhir();
  await assert.rejects(v.mintaVerifikasi(id), { status: 429 });
  await geser(id, { dibuat: new Date(Date.now() - 2 * MENIT) });
  await v.mintaVerifikasi(id);
  assert.equal(await v.verifikasiEmail(lama), false);
  assert.equal(await v.verifikasiEmail(tokenTerakhir()), true);
});

test("ADMIN_EMAILS baru jadi admin setelah verifikasi, dan peran yang dicabut tidak kembali", async () => {
  const { id, peran } = await daftar("ketua@uji.id");
  assert.equal(peran, "mahasiswa");
  await v.mintaVerifikasi(id);
  const token = tokenTerakhir();
  await v.verifikasiEmail(token);
  assert.equal((await akun(id)).peran, "admin");
  await u.db.update(p).set({ peran: "mahasiswa" }).where(eq(p.id, id));
  await v.verifikasiEmail(token);
  assert.equal((await akun(id)).peran, "mahasiswa");
});

test("akun belum terverifikasi tidak bisa mengunggah (AB-05)", async () => {
  const { id } = await daftar("d@uji.id");
  await assert.rejects(pastikanTerverifikasi(u.db, id), { status: 403, message: /[Vv]erifikasi/ });
  await v.mintaVerifikasi(id);
  await v.verifikasiEmail(tokenTerakhir());
  await pastikanTerverifikasi(u.db, id);
});

test("sesi membawa status verifikasi untuk pengingat di halaman", async () => {
  const { id } = await daftar("e@uji.id");
  assert.equal((await cariSesi(await simpanSesi(id))).emailTerverifikasi, false);
});

test("produksi tanpa SMTP_URL: akun langsung bisa mengunggah, tetapi ADMIN_EMAILS tidak memberi peran admin", async (k) => {
  const { NODE_ENV } = process.env;
  k.after(() => {
    if (NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = NODE_ENV;
    delete process.env.SMTP_URL;
  });
  process.env.ADMIN_EMAILS += ",ketua2@uji.id";
  const { id } = await daftar("ketua2@uji.id");
  const sesi = await simpanSesi(id);
  process.env.NODE_ENV = "production";
  await pastikanTerverifikasi(u.db, id);
  const s = await cariSesi(sesi);
  assert.equal(s.emailTerverifikasi, true);
  assert.equal(s.peran, "mahasiswa");

  process.env.SMTP_URL = "smtp://uji.invalid"; // begitu email aktif, verifikasinya wajib lagi
  await assert.rejects(pastikanTerverifikasi(u.db, id), { status: 403 });
  assert.equal((await cariSesi(sesi)).emailTerverifikasi, false);
});

/* ---------- reset sandi (SKPL-F-04) ---------- */

test("tautan reset berlaku 1 jam, sekali pakai, mengeluarkan semua sesi, dan membuka kunci", async () => {
  const { id } = await daftar("r1@uji.id");
  const sesi = await simpanSesi(id);
  await v.mintaReset("r1@uji.id");
  const token = tokenTerakhir();
  const [row] = await u.db.select().from(t).where(eq(t.pengguna, id));
  const menit = (row.kedaluwarsa - Date.now()) / MENIT;
  assert.ok(menit > 59 && menit <= 60);
  await u.db.update(p).set({ terkunciSampai: new Date(Date.now() + 15 * MENIT) }).where(eq(p.id, id));

  await v.resetSandi(token, "sandibaru9");
  assert.equal(await cariSesi(sesi), null);
  assert.equal((await masukAkun("r1@uji.id", "sandibaru9")).id, id);
  await assert.rejects(masukAkun("r1@uji.id", "abcd1234"), { status: 401 });
  assert.equal((await akun(id)).emailTerverifikasi, true, "membuka tautan membuktikan emailnya");
  await assert.rejects(v.resetSandi(token, "sandilain9"), { status: 400, message: /tidak berlaku/ });
});

test("reset paralel dengan token yang sama hanya berhasil sekali", async () => {
  await daftar("r2@uji.id");
  await v.mintaReset("r2@uji.id");
  const token = tokenTerakhir();
  const h = await Promise.allSettled([v.resetSandi(token, "sandisatu1"), v.resetSandi(token, "sandidua2")]);
  assert.equal(h.filter((x) => x.status === "fulfilled").length, 1);
});

test("tautan reset kedaluwarsa ditolak, dan token verifikasi tidak bisa dipakai untuk reset", async () => {
  const { id } = await daftar("r3@uji.id");
  await v.mintaVerifikasi(id);
  await assert.rejects(v.resetSandi(tokenTerakhir(), "sandibaru9"), { status: 400 });
  await v.mintaReset("r3@uji.id");
  await geser(id, { kedaluwarsa: new Date(Date.now() - 1) });
  await assert.rejects(v.resetSandi(tokenTerakhir(), "sandibaru9"), { status: 400 });
});

test("email tak terdaftar, akun contoh, dan permintaan beruntun: diam saja tanpa email", async () => {
  await v.mintaReset("tidak-ada@uji.id");
  await v.mintaReset("mhs1@uji.id"); // akun contoh tanpa sandi
  assert.equal(log.mock.callCount(), 0);
  await daftar("r4@uji.id");
  await v.mintaReset("r4@uji.id");
  await v.mintaReset("r4@uji.id");
  assert.equal(log.mock.callCount(), 1);
});

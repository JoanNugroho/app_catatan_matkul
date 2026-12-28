import { afterEach, before, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";

process.env.ADMIN_EMAILS = "ketua@uji.id";
delete process.env.SMTP_URL;
const v = await import("./verifikasi.ts");
const { daftarAkun } = await import("./akun.ts");
const { buatCatatan } = await import("./catatan.ts");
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
  const isi = { matkul: "basis-data", judul: "Judul", pertemuan: 1, isi: "x".repeat(40), tag: [] };
  await assert.rejects(buatCatatan(id, isi), { status: 403, message: /[Vv]erifikasi/ });
  await v.mintaVerifikasi(id);
  await v.verifikasiEmail(tokenTerakhir());
  assert.equal((await buatCatatan(id, isi)).status, "Menunggu");
});

test("sesi membawa status verifikasi untuk pengingat di halaman", async () => {
  const { id } = await daftar("e@uji.id");
  assert.equal((await cariSesi(await simpanSesi(id))).emailTerverifikasi, false);
});

import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { hashSandi } from "./sandi.ts";
import { periksa, SKEMA } from "./validasi.ts";

const pr = await import("./profil.ts");
const { getPengguna } = await import("./kueri.ts");
const { cariSesi, hashToken, simpanSesi } = await import("./sesi.ts");
const { resetSandi } = await import("./verifikasi.ts");
const { masukAkun } = await import("./akun.ts");
let u;
before(async () => {
  u = await siapkanDb();
  await u.db.update(u.schema.pengguna).set({ sandiHash: await hashSandi("lama1234") }).where(eq(u.schema.pengguna.username, "mhs1"));
});
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("isi")]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("isi")]);

test("ubah sebagian data diri; field lain dari klien dibuang", async () => {
  const d = periksa(SKEMA.profil, { nama: "Nama Baru", peran: "admin", email: "x@x.id" }, true).data;
  assert.deepEqual(d, { nama: "Nama Baru" });
  await pr.ubahProfil(u.id.mhs1, d);
  const saya = await pr.profilSaya(u.id.mhs1);
  assert.equal(saya.nama, "Nama Baru");
  assert.equal(saya.email, "mhs1@uji.id");
  assert.ok(!("sandiHash" in saya));
});

test("ganti sandi: sandi lama wajib benar, perangkat lain keluar", async () => {
  const [ini, lain] = [await simpanSesi(u.id.mhs1), await simpanSesi(u.id.mhs1)];
  await assert.rejects(pr.gantiSandi(u.id.mhs1, ini, "salah123", "baru5678"), (e) => e.status === 400 && Boolean(e.galat.sandiLama));
  await pr.gantiSandi(u.id.mhs1, ini, "lama1234", "baru5678");
  assert.ok(await cariSesi(ini));
  assert.equal(await cariSesi(lain), null);
  assert.ok(await masukAkun("mhs1@uji.id", "baru5678"));
  assert.ok(!periksa(SKEMA.gantiSandi, { sandiLama: "baru5678", password: "tanpaangka" }).ok);
});

test("tipe foto dicek dari isinya", () => {
  assert.equal(pr.tipeGambar(PNG), "image/png");
  assert.equal(pr.tipeGambar(JPG), "image/jpeg");
  for (const s of ["<svg onload=alert(1)>", "GIF89a", ""]) assert.equal(pr.tipeGambar(Buffer.from(s)), null);
});

test("simpan, ganti, dan hapus foto", async () => {
  assert.equal((await getPengguna("mhs1")).foto, undefined);
  await pr.simpanFoto(u.id.mhs1, PNG);
  await pr.simpanFoto(u.id.mhs1, JPG);
  const f = await pr.ambilFoto("mhs1");
  assert.equal(f.tipe, "image/jpeg");
  assert.deepEqual(Buffer.from(f.data), JPG);
  assert.match((await getPengguna("mhs1")).foto, /^\/api\/pengguna\/mhs1\/foto\?v=\d+$/);
  await assert.rejects(pr.simpanFoto(u.id.mhs1, Buffer.from("bukan gambar")), { status: 400, message: /JPG atau PNG/ });
  await pr.hapusFoto(u.id.mhs1);
  assert.equal(await pr.ambilFoto("mhs1"), undefined);
  assert.equal((await getPengguna("mhs1")).foto, undefined);
});

test("foto lebih dari 2 MB ditolak dengan ukurannya", async () => {
  const besar = Buffer.concat([PNG, Buffer.alloc(pr.MAKS_FOTO)]);
  await assert.rejects(pr.simpanFoto(u.id.mhs1, besar), { status: 413, message: /2 MB/ });
});

test("ganti sandi mematikan tautan reset milik akun itu saja (F-04, F-05)", async () => {
  const { tokenEmail: t } = u.schema;
  const dibuat = { kedaluwarsa: new Date(Date.now() + 3_600_000) };
  await u.db.insert(t).values([
    { pengguna: u.id.mhs1, jenis: "reset", tokenHash: hashToken("reset-mhs1"), ...dibuat },
    { pengguna: u.id.mhs1, jenis: "verifikasi", tokenHash: hashToken("verif-mhs1"), ...dibuat },
    { pengguna: u.id.mhs2, jenis: "reset", tokenHash: hashToken("reset-mhs2"), ...dibuat },
  ]);
  await pr.gantiSandi(u.id.mhs1, await simpanSesi(u.id.mhs1), "baru5678", "ganti9012");
  await assert.rejects(resetSandi("reset-mhs1", "curian123"), { status: 400, message: /tidak berlaku/ });
  const sisa = await u.db.select({ pengguna: t.pengguna, jenis: t.jenis }).from(t);
  assert.deepEqual(sisa.map((x) => `${x.pengguna}:${x.jenis}`).sort(), [`${u.id.mhs1}:verifikasi`, `${u.id.mhs2}:reset`].sort());
});

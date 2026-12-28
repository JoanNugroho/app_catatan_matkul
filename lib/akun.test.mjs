import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { periksa, SKEMA, VERSI_SK } from "./validasi.ts";

const akun = await import("./akun.ts");
let u;
before(async () => (u = await siapkanDb()));

const isian = {
  username: "budi", nama: "Budi Santoso", email: "Budi@Uji.id", password: "abcd1234",
  prodi: "Sistem Informasi", angkatan: "2024", setujuSk: "on",
};
const baca = async (email) => (await u.db.select().from(u.schema.pengguna).where(eq(u.schema.pengguna.email, email)))[0];

test("sandi baru wajib huruf dan angka, minimal 8 karakter", () => {
  for (const password of ["abcdefgh", "12345678", "abc123", ""]) {
    const r = periksa(SKEMA.daftar, { ...isian, password });
    assert.ok(!r.ok && r.galat.password, password);
  }
  assert.ok(periksa(SKEMA.daftar, isian).ok);
});

test("prodi dan angkatan wajib dan masuk akal", () => {
  const r = periksa(SKEMA.daftar, { ...isian, prodi: "", angkatan: "" });
  assert.deepEqual(Object.keys(r.galat).sort(), ["angkatan", "prodi"]);
  for (const angkatan of [1999, new Date().getFullYear() + 2]) assert.ok(!periksa(SKEMA.daftar, { ...isian, angkatan }).ok);
});

test("daftar menyimpan prodi dan angkatan, sandi di-hash", async () => {
  await akun.daftarAkun(periksa(SKEMA.daftar, isian).data);
  const a = await baca("budi@uji.id");
  assert.equal(a.prodi, "Sistem Informasi");
  assert.equal(a.angkatan, 2024);
  assert.ok(!a.sandiHash.includes("abcd1234"));
});

test("email atau username kembar ditolak dengan pesan yang jelas", async () => {
  const d = periksa(SKEMA.daftar, isian).data;
  await assert.rejects(akun.daftarAkun({ ...d, username: "lain" }), { status: 409, message: /Email .* sudah terdaftar/ });
  await assert.rejects(akun.daftarAkun({ ...d, email: "lain@uji.id" }), { status: 409, message: /Username .* sudah dipakai/ });
});

test("tanpa persetujuan S&K pendaftaran ditolak (SKPL-F-21)", () => {
  for (const setujuSk of [undefined, "", false, "tidak"]) {
    const r = periksa(SKEMA.daftar, { ...isian, setujuSk });
    assert.ok(!r.ok && r.galat.setujuSk);
  }
  assert.ok(periksa(SKEMA.daftar, { ...isian, setujuSk: true }).ok);
});

test("versi S&K yang disetujui dicatat, akun lama kosong", async () => {
  assert.equal(VERSI_SK, "1.0");
  assert.equal((await baca("budi@uji.id")).versiSk, VERSI_SK);
  assert.equal((await baca("mhs1@uji.id")).versiSk, null);
});

import { before, test } from "node:test";
import assert from "node:assert/strict";
import { siapkanDb } from "./uji/db.mjs";

const k = await import("./kueri.ts");
let u, tampil, tunggu, hapus;
before(async () => {
  u = await siapkanDb();
  tampil = await u.catat({ disukai: 5, dibaca: 10, dibuat: new Date("2026-12-01T20:00:00Z"), pertemuan: 2 });
  tunggu = await u.catat({ status: "Menunggu", disukai: 100 });
  hapus = await u.catat({ status: "Dihapus" });
  await u.catat({ status: "Disembunyikan", penulis: u.id.mhs2 });
});

test("publik hanya melihat catatan yang disetujui", async () => {
  for (const daftar of [
    await k.catatanByMatkul("basis-data"),
    await k.catatanByPenulis("mhs1"),
    await k.catatanTerbaru(),
    await k.catatanTerpopuler(),
  ]) assert.deepEqual(daftar.map((c) => c.id), [tampil]);
  assert.equal(await k.getCatatan(tunggu), undefined);
  assert.equal((await k.getCatatan(tampil)).penulis, "mhs1");
});

test("tanggal memakai waktu Jakarta", async () => {
  assert.equal((await k.getCatatan(tampil)).tanggal, "2026-12-02");
});

test("penulis dan admin boleh membuka yang belum disetujui, Dihapus hanya admin", async () => {
  const penulis = { id: u.id.mhs1, peran: "mahasiswa" };
  const lain = { id: u.id.mhs2, peran: "mahasiswa" };
  const admin = { id: u.id.admin, peran: "admin" };
  assert.ok(await k.getCatatan(tunggu, penulis));
  assert.ok(await k.getCatatan(tunggu, admin));
  assert.equal(await k.getCatatan(tunggu, lain), undefined);
  assert.equal(await k.getCatatan(hapus, penulis), undefined);
  assert.ok(await k.getCatatan(hapus, admin));
});

test("email dan hash sandi tidak pernah ikut", async () => {
  const semua = [await k.getPengguna("mhs1"), ...(await k.kontributorTeratas()), ...(await k.kontributorMatkul("basis-data"))];
  assert.ok(semua.length >= 3);
  for (const p of semua) assert.ok(!("email" in p) && !("sandiHash" in p) && !JSON.stringify(p).includes("@uji.id"));
});

test("statistik dan peringkat hanya menghitung yang disetujui (AB-13)", async () => {
  assert.deepEqual(await k.statistikPengguna("mhs1"), {
    jumlah: 1, terverifikasi: 1, persenVerif: 100, dibaca: 10, disukai: 5, matkul: ["basis-data"],
  });
  assert.equal((await k.statistikPengguna("mhs2")).jumlah, 0);
  assert.deepEqual((await k.kontributorTeratas()).map((p) => p.username), ["mhs1"]);
  assert.deepEqual(await k.ringkasanSitus(), { catatan: 1, matkul: 1, kontributor: 1, dibaca: 10 });
});

test("matkul", async () => {
  assert.equal((await k.getMatkul("basis-data")).nama, "Basis Data");
  assert.equal(await k.getMatkul("tidak-ada"), undefined);
  assert.deepEqual((await k.matkulPopuler(3)).map((m) => m.slug), ["basis-data"]);
  assert.equal((await k.semuaMatkul()).length, 1);
});

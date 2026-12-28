import { before, test } from "node:test";
import assert from "node:assert/strict";
import { siapkanDb } from "./uji/db.mjs";
import { periksa, SKEMA } from "./validasi.ts";

const laporan = await import("./laporan.ts");
let u;
before(async () => (u = await siapkanDb()));
const lapor = (siapa, catatan, isi = {}) =>
  laporan.buatLaporan(u.id[siapa], { catatan, kategori: "buatan_ai", keterangan: "", ...isi });

test("kategori sesuai SKPL-F-15", () => {
  for (const kategori of ["hak_cipta", "buatan_ai", "tidak_pantas", "salah_kategori", "berkas_rusak", "lainnya"])
    assert.ok(periksa(SKEMA.laporan, { catatan: "x", kategori }).ok);
  assert.ok(!periksa(SKEMA.laporan, { catatan: "x", kategori: "spam" }).ok);
  assert.ok(!periksa(SKEMA.laporan, { catatan: "x", kategori: "lainnya", keterangan: "x".repeat(301) }).ok);
});

test("satu laporan per pengguna per catatan (AB-08)", async () => {
  const id = await u.catat();
  assert.equal((await lapor("mhs2", id)).status, "Terbuka");
  await assert.rejects(lapor("mhs2", id, { kategori: "hak_cipta" }), { status: 409, message: /sudah melaporkan/ });
  await lapor("mhs3", id);
});

test("alasan lainnya wajib berketerangan", async () => {
  const id = await u.catat();
  await assert.rejects(lapor("mhs2", id, { kategori: "lainnya" }), (e) => e.status === 400 && Boolean(e.galat.keterangan));
  await lapor("mhs2", id, { kategori: "lainnya", keterangan: "Isinya resep masakan." });
});

test("hanya catatan yang tampil publik yang bisa dilaporkan", async () => {
  await assert.rejects(lapor("mhs2", await u.catat({ status: "Menunggu" })), { status: 404 });
  await assert.rejects(lapor("mhs2", "tidak-ada"), { status: 404 });
});

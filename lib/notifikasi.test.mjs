import { before, test } from "node:test";
import assert from "node:assert/strict";
import { siapkanDb } from "./uji/db.mjs";

const { kirimNotifikasi, daftarNotifikasi, tandaiDibaca } = await import("./notifikasi.ts");
let u;
before(async () => {
  u = await siapkanDb();
  const catatan = await u.catat();
  for (const pesan of ["satu", "dua", "tiga"]) {
    await kirimNotifikasi(u.db, [{ pengguna: u.id.mhs1, jenis: "disetujui", pesan, catatan }]);
  }
  await kirimNotifikasi(u.db, [{ pengguna: u.id.mhs2, jenis: "laporan_selesai", pesan: "punya mhs2" }]);
  await kirimNotifikasi(u.db, []);
});

test("hanya milik sendiri, terbaru di atas, beserta jumlah belum dibaca", async () => {
  const r = await daftarNotifikasi(u.id.mhs1);
  assert.deepEqual(r.daftar.map((n) => n.pesan), ["tiga", "dua", "satu"]);
  assert.equal(r.belumDibaca, 3);
});

test("menandai satu lalu semua; milik orang lain tidak bisa disentuh", async () => {
  const [n] = (await daftarNotifikasi(u.id.mhs1)).daftar;
  assert.equal(await tandaiDibaca(u.id.mhs2, n.id), 0);
  assert.equal(await tandaiDibaca(u.id.mhs1, n.id), 1);
  assert.equal((await daftarNotifikasi(u.id.mhs1)).belumDibaca, 2);
  await tandaiDibaca(u.id.mhs1);
  assert.equal((await daftarNotifikasi(u.id.mhs1)).belumDibaca, 0);
  assert.equal((await daftarNotifikasi(u.id.mhs2)).belumDibaca, 1);
});

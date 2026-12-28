import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { periksa, SKEMA } from "./validasi.ts";

const { moderasi, hapusSendiri, riwayatModerasi } = await import("./moderasi.ts");
const { daftarNotifikasi } = await import("./notifikasi.ts");
let u;
before(async () => (u = await siapkanDb()));
const status = async (id) =>
  (await u.db.select({ s: u.schema.catatan.status }).from(u.schema.catatan).where(eq(u.schema.catatan.id, id)))[0].s;

test("transisi status mengikuti SKPL 8.1", async () => {
  const semua = ["Menunggu", "Disetujui", "Ditolak", "Disembunyikan", "Dihapus"];
  const sah = {
    setujui: { Menunggu: "Disetujui" },
    tolak: { Menunggu: "Ditolak" },
    sembunyikan: { Disetujui: "Disembunyikan" },
    pulihkan: { Disembunyikan: "Disetujui" },
    hapus: { Menunggu: "Dihapus", Disetujui: "Dihapus", Ditolak: "Dihapus", Disembunyikan: "Dihapus" },
  };
  for (const [aksi, peta] of Object.entries(sah)) {
    for (const asal of semua) {
      const id = await u.catat({ status: asal });
      if (peta[asal]) await moderasi(u.id.admin, id, aksi, "alasan jelas");
      else await assert.rejects(moderasi(u.id.admin, id, aksi, "alasan jelas"), { status: 409 }, `${aksi} dari ${asal}`);
      assert.equal(await status(id), peta[asal] ?? asal);
    }
  }
});

test("tolak, sembunyikan, dan hapus wajib beralasan (AB-10)", async () => {
  for (const [aksi, asal] of [["tolak", "Menunggu"], ["sembunyikan", "Disetujui"], ["hapus", "Disetujui"]]) {
    const id = await u.catat({ status: asal });
    await assert.rejects(moderasi(u.id.admin, id, aksi, ""), (e) => e.status === 400 && Boolean(e.galat.alasan));
    assert.equal(await status(id), asal);
  }
  await moderasi(u.id.admin, await u.catat({ status: "Menunggu" }), "setujui", "");
});

test("keputusan kedua ditolak dan log tidak ganda", async () => {
  const id = await u.catat({ status: "Menunggu" });
  const hasil = await Promise.allSettled([
    moderasi(u.id.admin, id, "setujui", ""),
    moderasi(u.id.admin, id, "tolak", "buram"),
  ]);
  assert.deepEqual(hasil.map((h) => h.status), ["fulfilled", "rejected"]);
  const log = await riwayatModerasi(id);
  assert.equal(log.length, 1);
  assert.deepEqual([log[0].aksi, log[0].admin.username], ["setujui", "admin"]);
});

test("kontributor menerima alasan", async () => {
  const id = await u.catat({ status: "Menunggu", judul: "Foto papan", penulis: u.id.mhs4 });
  await moderasi(u.id.admin, id, "tolak", "Fotonya buram.");
  const [n] = (await daftarNotifikasi(u.id.mhs4)).daftar;
  assert.equal(n.jenis, "ditolak");
  assert.match(n.pesan, /Foto papan.*Fotonya buram\./);
  assert.equal(n.catatan, id);
});

test("catatan tak dikenal 404", () => assert.rejects(moderasi(u.id.admin, "tidak-ada", "setujui", ""), { status: 404 }));

test("penulis menghapus catatannya sendiri, orang lain tidak bisa", async () => {
  const id = await u.catat();
  await assert.rejects(hapusSendiri(u.id.mhs2, id), { status: 403 });
  await hapusSendiri(u.id.mhs1, id);
  assert.equal(await status(id), "Dihapus");
  await assert.rejects(hapusSendiri(u.id.mhs1, id), { status: 404 });
});

test("skema moderasi: alasan maksimal 300 karakter", () => {
  assert.ok(periksa(SKEMA.moderasiCatatan, { aksi: "setujui" }).ok);
  assert.ok(!periksa(SKEMA.moderasiCatatan, { aksi: "tolak", alasan: "x".repeat(301) }).ok);
  assert.ok(!periksa(SKEMA.moderasiCatatan, { aksi: "ubah" }).ok);
});

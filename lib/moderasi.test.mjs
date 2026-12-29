import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { periksa, SKEMA } from "./validasi.ts";

const { moderasi: moderasiVersi, hapusSendiri, riwayatModerasi } = await import("./moderasi.ts");
const { daftarNotifikasi } = await import("./notifikasi.ts");
let u;
before(async () => (u = await siapkanDb()));
const status = async (id) =>
  (await u.db.select({ s: u.schema.catatan.status }).from(u.schema.catatan).where(eq(u.schema.catatan.id, id)))[0].s;

const versi = async (id) =>
  (await u.db.select({ v: u.schema.catatan.diperbarui }).from(u.schema.catatan).where(eq(u.schema.catatan.id, id)))[0]?.v.toJSON();
/** Admin yang sudah melihat versi terbarunya. */
const moderasi = async (admin, id, aksi, alasan) => moderasiVersi(admin, id, aksi, alasan, (await versi(id)) ?? new Date().toJSON());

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

test("catatan yang diubah saat ditinjau tidak bisa diputuskan sebelum dilihat lagi (AB-02)", async () => {
  for (const aksi of ["setujui", "tolak"]) {
    const id = await u.catat({ status: "Menunggu" });
    const dilihat = await versi(id);
    await u.db
      .update(u.schema.catatan)
      .set({ pathBerkas: "baru.pdf", diperbarui: new Date(Date.parse(dilihat) + 1) })
      .where(eq(u.schema.catatan.id, id));
    await assert.rejects(moderasiVersi(u.id.admin, id, aksi, "buram", dilihat), (e) => e.status === 409 && /versi terbarunya/.test(e.message));
    assert.equal(await status(id), "Menunggu");
    assert.equal((await riwayatModerasi(id)).length, 0);
    await moderasi(u.id.admin, id, aksi, "buram");
  }
});

test("setujui dan tolak wajib menyebut versi yang dilihat", async () => {
  const id = await u.catat({ status: "Menunggu" });
  for (const v of [undefined, "", "bukan tanggal"]) {
    await assert.rejects(moderasiVersi(u.id.admin, id, "setujui", "", v), { status: 400 });
    await assert.rejects(moderasiVersi(u.id.admin, id, "tolak", "buram", v), { status: 400 });
  }
  assert.equal(await status(id), "Menunggu");
  await moderasiVersi(u.id.admin, id, "hapus", "spam"); // aksi lain tidak bergantung pada versi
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

test("orang yang tidak boleh melihat catatannya mendapat 404 saat menghapus (AB-02)", async () => {
  for (const asal of ["Menunggu", "Ditolak", "Disembunyikan", "Dihapus"]) {
    const id = await u.catat({ status: asal });
    await assert.rejects(hapusSendiri(u.id.mhs2, id), { status: 404 }, asal);
    assert.equal(await status(id), asal);
  }
  await assert.rejects(hapusSendiri(u.id.admin, await u.catat({ status: "Menunggu" })), { status: 403 });
  await assert.rejects(hapusSendiri(u.id.admin, await u.catat({ status: "Dihapus" })), { status: 404 });
});

test("skema moderasi: alasan maksimal 300 karakter", () => {
  assert.ok(periksa(SKEMA.moderasiCatatan, { aksi: "setujui" }).ok);
  assert.ok(!periksa(SKEMA.moderasiCatatan, { aksi: "tolak", alasan: "x".repeat(301) }).ok);
  assert.ok(!periksa(SKEMA.moderasiCatatan, { aksi: "ubah" }).ok);
});

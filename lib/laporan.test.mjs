import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";
import { periksa, SKEMA } from "./validasi.ts";

const laporan = await import("./laporan.ts");
const { moderasi, hapusSendiri, riwayatModerasi } = await import("./moderasi.ts");
const { daftarNotifikasi } = await import("./notifikasi.ts");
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

test("penulis tidak bisa melaporkan catatannya sendiri (SKPL-F-15)", async () => {
  const id = await u.catat();
  await assert.rejects(lapor("mhs1", id), { status: 403, message: /Catatan Saya/ });
  assert.deepEqual(await statusLaporan(id), []);
});

test("lapor ulang setelah ditinjau tidak disebut masih ditinjau", async () => {
  const id = await u.catat();
  await lapor("mhs2", id);
  await assert.rejects(lapor("mhs2", id), { status: 409, message: /sedang ditinjau/ });
  await laporan.tanganiLaporan(u.id.admin, id, "tolak", "");
  await assert.rejects(lapor("mhs2", id), { status: 409, message: /sudah pernah melaporkan.*sudah ditinjau/ });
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

const status = async (id) =>
  (await u.db.select({ s: u.schema.catatan.status }).from(u.schema.catatan).where(eq(u.schema.catatan.id, id)))[0].s;
const statusLaporan = async (id) =>
  (await u.db.select({ s: u.schema.laporan.status }).from(u.schema.laporan).where(eq(u.schema.laporan.catatan, id))).map((r) => r.s);
const terbaru = async (siapa) => (await daftarNotifikasi(u.id[siapa])).daftar[0];
const notifikasi = async (siapa, catatan) =>
  (await daftarNotifikasi(u.id[siapa])).daftar.filter((n) => n.catatan === catatan);
const tigaLaporan = async () => {
  const id = await u.catat();
  for (const s of ["mhs2", "mhs3", "mhs4"]) await lapor(s, id);
  return id;
};

test("laporan terbuka ketiga menyembunyikan catatan (AB-09)", async () => {
  const id = await u.catat();
  await lapor("mhs2", id);
  await lapor("mhs3", id);
  assert.equal(await status(id), "Disetujui");
  await lapor("mhs4", id);
  assert.equal(await status(id), "Disembunyikan");
  const log = await riwayatModerasi(id);
  assert.deepEqual([log.length, log[0].aksi, log[0].admin], [1, "sembunyikan", null]);
  assert.equal((await terbaru("mhs1")).jenis, "disembunyikan");
  assert.deepEqual(await statusLaporan(id), ["Terbuka", "Terbuka", "Terbuka"]);
});

test("tiga laporan bersamaan tetap menyembunyikan tepat sekali", async () => {
  const id = await u.catat();
  await Promise.all(["mhs2", "mhs3", "mhs4"].map((s) => lapor(s, id)));
  assert.equal(await status(id), "Disembunyikan");
  assert.equal((await riwayatModerasi(id)).length, 1);
});

test("menolak laporan memulihkan catatan dan memberi tahu pelapor", async () => {
  const id = await tigaLaporan();
  await laporan.tanganiLaporan(u.id.admin, id, "tolak", "");
  assert.equal(await status(id), "Disetujui");
  assert.deepEqual(await statusLaporan(id), ["Ditolak", "Ditolak", "Ditolak"]);
  assert.equal((await terbaru("mhs3")).jenis, "laporan_selesai");
  assert.equal((await terbaru("mhs1")).jenis, "dipulihkan");
  // cukup satu kabar untuk kontributor: catatannya dipulihkan
  assert.equal((await notifikasi("mhs1", id)).filter((n) => n.jenis === "laporan_selesai").length, 0);
  await assert.rejects(laporan.tanganiLaporan(u.id.admin, id, "tolak", ""), { status: 409 });
});

test("menolak laporan pada catatan yang masih tampil tidak mengubah catatannya", async () => {
  const id = await u.catat();
  await lapor("mhs2", id);
  await laporan.tanganiLaporan(u.id.admin, id, "tolak", "");
  assert.equal(await status(id), "Disetujui");
  assert.equal((await riwayatModerasi(id)).length, 0);
  const kabar = await notifikasi("mhs1", id);
  assert.deepEqual(kabar.map((n) => n.jenis), ["laporan_selesai"]);
  assert.match(kabar[0].pesan, /sudah ditinjau.*tetap tampil/);
  assert.doesNotMatch(kabar[0].pesan, /mhs2/);
});

test("menolak laporan pada catatan Menunggu atau Ditolak tetap mengabari kontributor sekali (SKPL-F-17)", async () => {
  for (const asal of ["Menunggu", "Ditolak"]) {
    const id = await u.catat();
    await lapor("mhs2", id);
    await lapor("mhs3", id);
    await u.db.update(u.schema.catatan).set({ status: asal }).where(eq(u.schema.catatan.id, id));
    await laporan.tanganiLaporan(u.id.admin, id, "tolak", "");
    assert.equal(await status(id), asal);
    const kabar = await notifikasi("mhs1", id);
    assert.deepEqual(kabar.map((n) => n.jenis), ["laporan_selesai"], asal);
    assert.match(kabar[0].pesan, new RegExp(`sudah ditinjau.*masih berstatus ${asal}`));
    assert.doesNotMatch(kabar[0].pesan, /tampil|mhs2|mhs3/);
  }
});

test("sembunyikan dan hapus wajib beralasan, laporan ditindaklanjuti", async () => {
  for (const [aksi, akhir] of [["sembunyikan", "Disembunyikan"], ["hapus", "Dihapus"]]) {
    const id = await tigaLaporan(); // sudah tersembunyi otomatis
    await assert.rejects(laporan.tanganiLaporan(u.id.admin, id, aksi, " "), { status: 400 });
    await laporan.tanganiLaporan(u.id.admin, id, aksi, "Terbukti menjiplak.");
    assert.equal(await status(id), akhir);
    assert.deepEqual(new Set(await statusLaporan(id)), new Set(["Ditindaklanjuti"]));
    assert.match((await terbaru("mhs1")).pesan, /Terbukti menjiplak\./);
    assert.equal((await riwayatModerasi(id)).at(-1).alasan, "Terbukti menjiplak.");
    assert.equal((await terbaru("mhs2")).jenis, "laporan_selesai");
  }
});

test("laporan ikut ditutup saat catatan dimoderasi langsung atau dihapus penulisnya", async () => {
  const a = await u.catat();
  await lapor("mhs2", a);
  await moderasi(u.id.admin, a, "sembunyikan", "Salah berkas.");
  assert.deepEqual(await statusLaporan(a), ["Ditindaklanjuti"]);
  const b = await tigaLaporan();
  await moderasi(u.id.admin, b, "pulihkan", "");
  assert.deepEqual(new Set(await statusLaporan(b)), new Set(["Ditolak"]));
  const c = await u.catat();
  await lapor("mhs2", c);
  await hapusSendiri(u.id.mhs1, c);
  assert.deepEqual(await statusLaporan(c), ["Ditindaklanjuti"]);
  const [kabar] = await notifikasi("mhs2", c);
  assert.match(kabar.pesan, /sudah dihapus oleh penulisnya/);
  assert.doesNotMatch(kabar.pesan, /Admin/);
});

test("daftar laporan dikelompokkan per catatan", async () => {
  const id = await tigaLaporan();
  const grup = await laporan.daftarLaporan("Terbuka");
  const g = grup.find((x) => x.catatan.id === id);
  assert.equal(g.terbuka, 3);
  assert.deepEqual(g.laporan.map((x) => x.pelapor.username), ["mhs2", "mhs3", "mhs4"]);
  assert.ok(grup.every((x, i) => i === 0 || grup[i - 1].terbuka >= x.terbuka));
  assert.ok(!JSON.stringify(grup).includes("@uji.id"));
});

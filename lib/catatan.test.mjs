import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";

const tmp = mkdtempSync(path.join(os.tmpdir(), "camat-catatan-"));
process.env.STORAGE_DIR = tmp;
after(() => rmSync(tmp, { recursive: true, force: true }));

const { db, schema, id, catat } = await siapkanDb();
const { bacaBerkas, simpanBerkas } = await import("./berkas.ts");
const { bersihkanBerkasTerhapus, bolehLihat, pastikanBelumDihapus, simpanCatatanBaru } = await import("./catatan.ts");
const { hapusSendiri, moderasi } = await import("./moderasi.ts");
const { sinkronkanBadge } = await import("./badge.ts");
const { ambilStatistikAdmin } = await import("./statistik.ts");

const HARI = 24 * 60 * 60_000;

test("yang boleh melihat catatan mengikuti statusnya", () => {
  const admin = { id: 9, peran: "admin" };
  const penulis = { id: 1, peran: "mahasiswa" };
  const lain = { id: 2, peran: "mahasiswa" };
  const siapa = (status) => [admin, penulis, lain, null].map((u) => bolehLihat({ status, penulis: 1 }, u));
  assert.deepEqual(siapa("Disetujui"), [true, true, true, true]);
  for (const s of ["Menunggu", "Ditolak", "Disembunyikan"]) assert.deepEqual(siapa(s), [true, true, false, false], s);
  assert.deepEqual(siapa("Dihapus"), [true, false, false, false]);
});

test("catatan baru disimpan Menunggu dengan pernyataan karya sendiri (AB-02, AB-01)", async () => {
  const baru = await simpanCatatanBaru(db, {
    id: "catatan-baru", judul: "Normalisasi", ringkasan: "ringkas", deskripsi: "", tahunAjaran: "2025/2026",
    matkul: "basis-data", penulis: id.mhs1, pertemuan: 1, tag: [], pathBerkas: "catatan/baru.pdf",
    namaBerkasAsli: "baru.pdf", tipeBerkas: "pdf", ukuranByte: 1,
  });
  assert.equal(baru.status, "Menunggu");
  const [row] = await db.select().from(schema.catatan).where(eq(schema.catatan.id, "catatan-baru"));
  assert.deepEqual([row.status, row.pernyataanKaryaSendiri], ["Menunggu", true]);
});

test("catatan Dihapus tidak bisa diubah lagi (SKPL 8.1)", () => {
  assert.throws(() => pastikanBelumDihapus("Dihapus"), { status: 409, message: /sudah dihapus/ });
  for (const s of ["Menunggu", "Disetujui", "Ditolak", "Disembunyikan"]) pastikanBelumDihapus(s);
});

test("berkas catatan yang dihapus baru dibersihkan setelah 30 hari (SKPL 7.3)", async () => {
  const dihapus = await catat({ pathBerkas: "catatan/a.pdf", tipeBerkas: "pdf" });
  await catat({ pathBerkas: "catatan/b.pdf", tipeBerkas: "pdf" });
  await simpanBerkas("catatan/a.pdf", Buffer.from("a"));
  await simpanBerkas("catatan/b.pdf", Buffer.from("b"));
  await hapusSendiri(id.mhs1, dihapus);
  assert.equal(await bersihkanBerkasTerhapus(new Date(Date.now() + 29 * HARI)), 0);
  assert.ok(await bacaBerkas("catatan/a.pdf"));
  assert.equal(await bersihkanBerkasTerhapus(new Date(Date.now() + 31 * HARI)), 1);
  assert.equal(await bacaBerkas("catatan/a.pdf"), null);
  assert.ok(await bacaBerkas("catatan/b.pdf"), "yang masih tampil tidak tersentuh");
});

test("catatan pertama yang disetujui memberi badge dan satu notifikasi", async () => {
  await sinkronkanBadge(db);
  const a = await catat({ penulis: id.mhs2, status: "Menunggu" });
  const b = await catat({ penulis: id.mhs2, status: "Menunggu" });
  for (const cid of [a, b]) {
    const [{ versi }] = await db.select({ versi: schema.catatan.diperbarui }).from(schema.catatan).where(eq(schema.catatan.id, cid));
    await moderasi(id.admin, cid, "setujui", "", versi.toJSON());
  }
  const notif = await db.select().from(schema.notifikasi).where(eq(schema.notifikasi.pengguna, id.mhs2));
  assert.deepEqual(notif.map((n) => n.jenis).sort(), ["badge", "disetujui", "disetujui"]);
});

test("statistik admin memakai status SKPL", async () => {
  await catat({ penulis: id.mhs3, status: "Disembunyikan" });
  const s = await ambilStatistikAdmin(db);
  assert.equal(s.catatanPerStatus.total.Disembunyikan, 1);
  assert.equal(s.targetKonten.catatanDisetujui, s.catatanPerStatus.total.Disetujui);
});

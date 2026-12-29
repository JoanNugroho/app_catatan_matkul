import { before, test } from "node:test";
import assert from "node:assert/strict";
import { count } from "drizzle-orm";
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

test("baris daftar membawa matkul dan penulisnya, isi lengkap hanya di detail", async () => {
  const [baris] = await k.catatanByPenulis("mhs1");
  assert.equal(baris.matkulDetail.nama, "Basis Data");
  assert.equal(baris.penulisDetail.nama, "Nama mhs1");
  assert.deepEqual(Object.keys(baris.penulisDetail).sort(), ["foto", "nama", "username", "warna"]);
  assert.ok(!("isi" in baris));
  assert.deepEqual((await k.getCatatan(tampil)).isi, [{ t: "p", teks: "isi" }]);
  assert.deepEqual((await k.kontributorTeratas(1))[0].namaMatkul, ["Basis Data"]);
});

test("jumlah catatan per matkul hanya yang disetujui (SKPL-F-09, AB-02)", async () => {
  const contoh = { semester: 3, sks: 0, dosen: "", prodi: "Teknik Informatika", deskripsi: "", warna: "teal", ikon: "code" };
  await u.db.insert(u.schema.mataKuliah).values([
    { ...contoh, slug: "kosong", kode: "TI300", nama: "Kosong" },
    { ...contoh, slug: "ramai", kode: "TI302", nama: "Ramai" },
    { ...contoh, slug: "nonaktif", kode: "TI303", nama: "Nonaktif", aktif: false },
  ]);
  for (const matkul of ["ramai", "ramai", "nonaktif"]) await u.catat({ matkul });
  const ringkas = (daftar) => daftar.map((m) => [m.slug, m.jumlahCatatan]);
  // basis-data juga punya catatan Menunggu, Dihapus, dan Disembunyikan: tidak ikut dihitung
  assert.deepEqual(ringkas(await k.semuaMatkul()), [["kosong", 0], ["basis-data", 1], ["ramai", 2]]);
  assert.deepEqual(ringkas(await k.matkulPopuler(2)), [["ramai", 2], ["basis-data", 1]]);
  assert.equal((await k.matkulPopuler()).length, 3);
});

test("detail membawa jenis dan ukuran berkas, tetapi tidak pernah lokasinya (SKPL-F-12, F-13)", async () => {
  const id = await u.catat({
    isi: [], deskripsi: "Bab 1", tahunAjaran: "2026/2027", jumlahUnduhan: 7,
    pathBerkas: "catatan/rahasia-123.pdf", tipeBerkas: "pdf", ukuranByte: 2048, namaBerkasAsli: "bab-1.pdf",
  });
  const c = await k.getCatatan(id);
  assert.deepEqual(c.berkas, { tipe: "pdf", ukuran: 2048 });
  assert.deepEqual([c.deskripsi, c.tahunAjaran, c.jumlahUnduhan, c.semester], ["Bab 1", "2026/2027", 7, 3]);
  assert.ok(!JSON.stringify(c).includes("rahasia-123"));
  assert.equal((await k.getCatatan(tampil)).berkas, null); // catatan lama yang isinya blok teks
});

test("form ubah hanya terbuka untuk penulisnya, termasuk yang ditolak, tidak termasuk yang dihapus (SKPL-F-07)", async () => {
  const ditolak = await u.catat({ status: "Ditolak", tag: ["SQL"] });
  const c = await k.catatanUntukDiubah(ditolak, u.id.mhs1);
  assert.deepEqual([c.status, c.tag, c.adaBerkas, c.matkul.slug], ["Ditolak", ["SQL"], false, "basis-data"]);
  assert.equal(await k.catatanUntukDiubah(ditolak, u.id.mhs2), undefined);
  assert.equal(await k.catatanUntukDiubah(ditolak, u.id.admin), undefined);
  assert.equal(await k.catatanUntukDiubah(hapus, u.id.mhs1), undefined);
});

test("tanda bermanfaat dicek per pengguna (SKPL-F-14)", async () => {
  await u.db.insert(u.schema.rating).values({ catatan: tampil, pengguna: u.id.mhs3 });
  assert.equal(await k.sudahMenilai(tampil, u.id.mhs3), true);
  assert.equal(await k.sudahMenilai(tampil, u.id.mhs4), false);
});

test("badge di profil: yang tercapai ditandai, sisanya menampilkan capaian (SKPL-F-22, AB-13)", async () => {
  for (const status of ["Disetujui", "Disetujui", "Menunggu"]) await u.catat({ status, penulis: u.id.mhs4 });
  const b = Object.fromEntries((await k.badgeProfil("mhs4")).map((x) => [x.kode, [x.didapat, x.capaian, x.target]]));
  assert.deepEqual(b["catatan-pertama"], [true, 1, 1]);
  assert.deepEqual(b["lima-catatan"], [false, 2, 5]);
  assert.deepEqual(await k.badgeProfil("tidak-ada"), []);
});

test("daftar semester diambil dari tabelnya, urut nomor", async () => {
  const daftar = await k.daftarSemester();
  const [{ n }] = await u.db.select({ n: count() }).from(u.schema.semester);
  assert.equal(daftar.length, n);
  assert.ok(n > 0);
  assert.deepEqual(daftar.map((s) => s.nomor), daftar.map((s) => s.nomor).toSorted((a, b) => a - b));
});

// Jalankan: npm test  (Node >= 23 menjalankan .ts langsung)
import { test } from "node:test";
import assert from "node:assert/strict";
import { periksa, SKEMA, slugify } from "./validasi.ts";
import { hashSandi, cocokSandi } from "./sandi.ts";

const matkul = {
  kode: "if2110",
  nama: "Struktur Data",
  semester: "3",
  sks: 3,
  dosen: "Dr. Hendra",
  prodi: "Informatika",
  deskripsi: "Array, linked list, stack, queue.",
  warna: "teal",
  ikon: "tree",
};

test("matkul valid dinormalisasi", () => {
  const r = periksa(SKEMA.matkul, matkul);
  assert.ok(r.ok);
  assert.equal(r.data.kode, "IF2110");
  assert.equal(r.data.semester, 3);
});

test("kategori (warna/ikon/semester) di luar daftar ditolak", () => {
  const r = periksa(SKEMA.matkul, { ...matkul, warna: "hitam", ikon: "x", semester: 15 });
  assert.ok(!r.ok);
  assert.deepEqual(Object.keys(r.galat).sort(), ["ikon", "semester", "warna"]);
});

test("parsial hanya cek field yang dikirim, field liar dibuang", () => {
  const r = periksa(SKEMA.matkul, { sks: 4, peran: "admin" }, true);
  assert.ok(r.ok);
  assert.deepEqual(r.data, { sks: 4 });
  assert.ok(!periksa(SKEMA.matkul, {}, true).ok);
});

test("angka kosong/boolean bukan bilangan", () => {
  for (const v of ["", null, true, 2.5]) assert.ok(!periksa(SKEMA.semester, { nomor: v, nama: "Semester" }).ok);
});

test("kategori laporan & status moderasi", () => {
  assert.ok(periksa(SKEMA.laporan, { catatan: "x", kategori: "hak_cipta" }).ok);
  assert.ok(!periksa(SKEMA.laporan, { catatan: "x", kategori: "iklan" }).ok);
  assert.ok(!periksa(SKEMA.moderasiCatatan, { aksi: "Hapus" }).ok);
});

test("tag dari string koma", () => {
  const r = periksa(SKEMA.catatanBerkas, {
    matkul: "basis-data", judul: "Judul ok", pertemuan: 2, tahunAjaran: "2025/2026", tag: "SQL, JOIN, SQL,",
    pernyataanKaryaSendiri: "true",
  });
  assert.ok(r.ok);
  assert.deepEqual(r.data.tag, ["SQL", "JOIN"]);
});

test("tahun ajaran paling jauh mulai tahun depan", () => {
  const tahun = new Date().getFullYear();
  const cek = (awal) => periksa(SKEMA.editCatatan, { tahunAjaran: `${awal}/${awal + 1}` }, true);
  assert.ok(cek(tahun + 1).ok);
  for (const awal of [tahun + 2, 2090]) assert.match(cek(awal).galat.tahunAjaran, /paling jauh/);
});

test("body bukan objek", () => assert.ok(!periksa(SKEMA.masuk, "a").ok));

test("slugify", () => assert.equal(slugify("Interaksi Manusia & Komputer"), "interaksi-manusia-komputer"));

test("hash sandi", async () => {
  const h = await hashSandi("rahasia123");
  assert.ok(await cocokSandi("rahasia123", h));
  assert.ok(!(await cocokSandi("salah", h)));
  assert.ok(!(await cocokSandi("apa", "")));
});

test("karakter NUL ditolak per kolom, termasuk di dalam tag", () => {
  const r = periksa(SKEMA.catatanBerkas, {
    matkul: "basis-data", judul: "Judul\u0000ok", deskripsi: "a\u0000", tahunAjaran: "2025/2026",
    tag: ["SQL", "a\u0000b"], pernyataanKaryaSendiri: true,
  });
  assert.deepEqual(Object.keys(r.galat).sort(), ["deskripsi", "judul", "tag"]);
  assert.match(r.galat.judul, /NUL.*ketik ulang/);
  for (const [k, v] of [["email", "a\u0000@b.co"], ["password", "rahasia\u0000"]])
    assert.match(periksa(SKEMA.masuk, { email: "a@b.co", password: "x", [k]: v }).galat[k], /NUL/, k);
});

test("isian wajib yang kosong: Wajib diisi (SKPL 6.1)", () => {
  const semua = { username: "", nama: "  ", email: "", password: "", prodi: undefined, angkatan: "", setujuSk: true };
  const g = periksa(SKEMA.daftar, semua).galat;
  assert.deepEqual(g, Object.fromEntries(["username", "nama", "email", "password", "prodi", "angkatan"].map((k) => [k, "Wajib diisi."])));
  assert.deepEqual(periksa(SKEMA.masuk, {}).galat, { email: "Wajib diisi.", password: "Wajib diisi." });
  const c = periksa(SKEMA.catatanBerkas, { pernyataanKaryaSendiri: true }).galat;
  assert.deepEqual(c, { matkul: "Wajib diisi.", judul: "Wajib diisi.", tahunAjaran: "Wajib diisi." });
});

test("pesan salah menyebut batas dan cara memperbaikinya", () => {
  assert.equal(periksa(SKEMA.profil, { nama: " ab " }, true).galat.nama, "Panjang 3–60 karakter, sekarang 2.");
  assert.equal(periksa(SKEMA.gantiSandi, { sandiLama: "x", password: "a1" }).galat.password, "Sandi 8–128 karakter, sekarang 2.");
  const tahun = new Date().getFullYear() + 1;
  assert.equal(periksa(SKEMA.profil, { angkatan: "19" }, true).galat.angkatan, `Isi dengan angka 2000–${tahun}.`);
  assert.equal(periksa(SKEMA.semester, { nomor: "abc", nama: "Semester" }).galat.nomor, "Isi dengan angka 1–14.");
  assert.match(periksa(SKEMA.masuk, { email: "budi", password: "x" }).galat.email, /nama@contoh\.com/);
});

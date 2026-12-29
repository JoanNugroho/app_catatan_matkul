import { test } from "node:test";
import assert from "node:assert/strict";
import "./uji/db.mjs";

const { keIsian, nomorHalaman, potongHalaman, semesterDari, urlCari } = await import("./cari.ts");
const { parseFilterCatatan } = await import("./pencarian.ts");

test("alamat pencarian hanya memuat yang terisi (SKPL-F-10, F-11)", () => {
  assert.equal(urlCari({}), "/cari");
  assert.equal(urlCari({ q: "  ", matkul: "", urut: "terbaru" }), "/cari");
  assert.equal(urlCari({ q: "basis data", semester: "3", urut: "rating" }, 2), "/cari?q=basis+data&semester=3&urut=rating&halaman=2");
});

test("alamat bolak-balik ke filter yang sama", () => {
  const url = urlCari({ q: "C++ & SQL", matkul: "basis-data", semester: "3", tahunAjaran: "2026/2027", tipeBerkas: "pdf", urut: "unduhan" }, 4);
  const f = parseFilterCatatan(new URL(url, "http://x").searchParams, false);
  assert.equal(f.q, "C++ & SQL");
  assert.equal(urlCari(keIsian(f), f.halaman), url);
});

test("nomor halaman", () => {
  assert.deepEqual(nomorHalaman(1, 1), [1]);
  assert.deepEqual(nomorHalaman(2, 4), [1, 2, 3, 4]);
  assert.deepEqual(nomorHalaman(1, 9), [1, 2, null, 9]);
  assert.deepEqual(nomorHalaman(5, 9), [1, null, 4, 5, 6, null, 9]);
  assert.deepEqual(nomorHalaman(4, 9), [1, 2, 3, 4, 5, null, 9]); // satu nomor tidak perlu disingkat jadi titik-titik
});

test("karakter NUL dibuang dan halaman dibatasi 10.000", () => {
  const f = parseFilterCatatan(new URLSearchParams("q=ba%00sis&matkul=%00&tahunAjaran=2025%002026&penulis=%00&halaman=99999999999999999999"), false);
  assert.deepEqual([f.q, f.matkul, f.tahunAjaran, f.penulis, f.halaman], ["basis", undefined, "20252026", undefined, 10_000]);
  assert.equal(parseFilterCatatan(new URLSearchParams("halaman=10000"), false).halaman, 10_000);
  assert.equal(parseFilterCatatan(new URLSearchParams("halaman=10001"), false).halaman, 10_000);
});

test("potongHalaman: 20 per halaman, nomor aneh atau kelewatan dibawa ke halaman yang ada", () => {
  const daftar = Array.from({ length: 45 }, (_, i) => i);
  assert.deepEqual(potongHalaman(daftar, "2"), { halaman: 2, total: 3, mulai: 20, data: daftar.slice(20, 40) });
  assert.equal(potongHalaman(daftar, 3).data.length, 5);
  assert.equal(potongHalaman(daftar, "999").halaman, 3);
  for (const n of [undefined, "abc", "-1", "0", ["2", "3"]]) assert.ok(potongHalaman(daftar, n).data.length, String(n));
  assert.equal(potongHalaman(daftar, "-1").halaman, 1);
  assert.deepEqual(potongHalaman([], 5), { halaman: 1, total: 1, mulai: 0, data: [] });
});

test("semesterDari: hanya nomor semester yang ada", () => {
  assert.equal(semesterDari("3", [1, 3]), 3);
  for (const n of [undefined, "", "2", "abc", "1.0", "03", ["1", "3"]]) assert.equal(semesterDari(n, [1, 3]), null, String(n));
});

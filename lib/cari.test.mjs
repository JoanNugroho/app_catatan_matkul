import { test } from "node:test";
import assert from "node:assert/strict";
import "./uji/db.mjs";

const { keIsian, nomorHalaman, urlCari } = await import("./cari.ts");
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

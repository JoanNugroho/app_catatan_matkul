import test from "node:test";
import assert from "node:assert/strict";
import { lajurLengkung, pilihDariKursor, posisiKipas, SUDUT, ukuranJudul, untukKipas } from "./kipas.ts";

test("poster tengah lurus, kiri dan kanan bercermin", () => {
  assert.deepEqual(posisiKipas(0), { x: 0, putar: 0, z: 100, tampak: 1 });
  const kiri = posisiKipas(-2);
  const kanan = posisiKipas(2);
  assert.equal(kiri.x, -kanan.x);
  assert.equal(kiri.putar, SUDUT);
  assert.equal(kanan.putar, -SUDUT);
  assert.ok(posisiKipas(1).z > kanan.z);
  assert.equal(posisiKipas(8).tampak, 0);
});

test("kursor di ujung memilih poster ujung dan posternya berada di bawah kursor", () => {
  const [lebar, poster, n] = [1440, 288, 15];
  assert.equal(pilihDariKursor(0, lebar, poster, n, 7).indeks, 0);
  assert.equal(pilihDariKursor(lebar, lebar, poster, n, 7).indeks, 14);
  for (const x of [200, 500, 900, 1200]) {
    const { geser } = pilihDariKursor(x, lebar, poster, n, -5);
    assert.ok(Math.abs(lebar / 2 + geser - x) < poster / 2, `kursor ${x}`);
  }
});

test("poster tidak bolak-balik di batas, dan satu poster tidak bergeser", () => {
  const tengah = pilihDariKursor(720, 1440, 288, 15, 7);
  assert.deepEqual(tengah, { indeks: 7, geser: 0 });
  assert.equal(pilihDariKursor(720 + 44, 1440, 288, 15, 7).indeks, 7);
  assert.deepEqual(pilihDariKursor(10, 1440, 288, 1, 0), { indeks: 0, geser: 0 });
});

test("kertas rata tidak menggeser lajur; kertas melengkung simetris", () => {
  assert.deepEqual(lajurLengkung(3, 8, 300, 0), { x: 0, z: 0, sudut: 0 });
  const a = lajurLengkung(0, 8, 300, 0.4);
  const b = lajurLengkung(7, 8, 300, 0.4);
  assert.ok(Math.abs(a.z - b.z) < 1e-9 && a.z < 0);
  assert.ok(Math.abs(a.sudut + b.sudut) < 1e-9);
});

test("kipas memuat matkul dengan catatan terbanyak tanpa mengacak urutan", () => {
  const daftar = [3, 0, 9, 1, 5].map((jumlahCatatan, i) => ({ i, jumlahCatatan }));
  const isi = (...a) => untukKipas(daftar, ...a).map((m) => m.i);
  assert.deepEqual(isi(3), [0, 2, 4]);
  assert.deepEqual(isi(9, 1), [0, 2, 3, 4], "yang kosong tidak ikut");
  assert.deepEqual(isi(9, 5), [0, 1, 2, 3, 4], "yang kosong menambal sampai batas minimum");
  assert.deepEqual(untukKipas([]), []);
});

test("judul poster: kata terpanjang selalu muat selebar poster", () => {
  assert.equal(ukuranJudul("Kalkulus"), 18.5);
  for (const nama of ["Jaringan Komputer", "Perkembangan Teknologi Komunikasi", "Pengantar Public Relations (PR)", "AI"]) {
    const u = ukuranJudul(nama);
    const terpanjang = Math.max(...nama.split(" ").map((k) => k.length));
    assert.ok(u >= 7 && u <= 25 && u * 0.56 * terpanjang <= 84, `${nama}: ${u}`);
  }
  assert.equal(ukuranJudul("x".repeat(120)), 7);
});

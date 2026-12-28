import { test } from "node:test";
import assert from "node:assert/strict";
import { dbKosong, migrasi } from "./uji/db.mjs";

// data lama (skema 0000) yang harus selamat saat database dinaikkan
async function dbLama() {
  const lite = await dbKosong();
  await migrasi(lite, 0, 0);
  await lite.exec(`
    insert into semester values (1, 'Semester 1');
    insert into mata_kuliah values ('md', 'TI101', 'Matdis', 1, 3, '', 'TI', 'Logika', 'teal', 'math');
    insert into pengguna (username, email, nama, sandi_hash) values ('a', 'a@x.id', 'A', 'x:y'), ('b', 'b@x.id', 'B', '');
    insert into catatan (id, judul, ringkasan, matkul, penulis, pertemuan, isi, status) values
      ('c1', 'J', 'r', 'md', 1, 1, '[]', 'Ditinjau'),
      ('c2', 'J', 'r', 'md', 1, 1, '[]', 'Terverifikasi'),
      ('c3', 'J', 'r', 'md', 1, 1, '[]', 'Ditolak');
    insert into laporan (catatan, pelapor, kategori, status) values
      ('c1', 1, 'spam', 'Selesai'), ('c1', 1, 'plagiat', 'Terbuka'), ('c1', 2, 'tidak-pantas', 'Ditolak'),
      ('c2', 1, 'salah-matkul', 'Selesai'), ('c2', 2, 'spam', 'Terbuka');
    insert into sesi values ('t1', 1, now() + interval '30 days'), ('t2', 1, now() + interval '1 day');
  `);
  return lite;
}

test("status catatan lama dipetakan ke status SKPL", async () => {
  const lite = await dbLama();
  await migrasi(lite, 1);
  const { rows } = await lite.query("select id, status::text from catatan order by id");
  assert.deepEqual(rows.map((r) => r.status), ["Menunggu", "Disetujui", "Ditolak"]);
  await lite.exec("insert into catatan (id, judul, ringkasan, matkul, penulis, pertemuan, isi) values ('c4','J','r','md',1,1,'[]')");
  const { rows: [baru] } = await lite.query("select status::text from catatan where id = 'c4'");
  assert.equal(baru.status, "Menunggu");
});

test("sesi lama 30 hari dipotong jadi paling lama 7 hari", async () => {
  const lite = await dbLama();
  await migrasi(lite, 1);
  const { rows } = await lite.query("select round(extract(epoch from kedaluwarsa - now()) / 86400)::int as hari from sesi order by token_hash");
  assert.deepEqual(rows.map((r) => r.hari), [7, 1]);
});

test("kategori dan status laporan dipetakan, laporan ganda disisakan yang terbaru", async () => {
  const lite = await dbLama();
  await migrasi(lite, 1);
  const { rows } = await lite.query("select catatan, pelapor, kategori::text, status::text from laporan order by id");
  assert.deepEqual(rows.map((r) => Object.values(r)), [
    ["c1", 1, "hak_cipta", "Terbuka"],
    ["c1", 2, "tidak_pantas", "Ditolak"],
    ["c2", 1, "salah_kategori", "Ditindaklanjuti"],
    ["c2", 2, "lainnya", "Terbuka"],
  ]);
});

test("akun lama dianggap sudah terverifikasi", async () => {
  const lite = await dbLama();
  await migrasi(lite, 1);
  const { rows } = await lite.query("select distinct email_terverifikasi as v from pengguna");
  assert.deepEqual(rows, [{ v: true }]);
});

test("database yang sudah memakai skema berkas (0001) juga naik tanpa kehilangan data", async () => {
  const lite = await dbLama();
  await migrasi(lite, 1, 1);
  await lite.exec("update catatan set path_berkas = 'catatan/x.pdf', tipe_berkas = 'pdf' where id = 'c2'; insert into rating values (2, 'c2')");
  await migrasi(lite, 2);
  const { rows } = await lite.query("select status::text, path_berkas, (select count(*)::int from rating) as rating from catatan where id = 'c2'");
  assert.deepEqual(rows, [{ status: "Disetujui", path_berkas: "catatan/x.pdf", rating: 1 }]);
});

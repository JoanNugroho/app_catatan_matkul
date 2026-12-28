import { test } from "node:test";
import assert from "node:assert/strict";
import { cekBerkas, MAKS_UKURAN_BERKAS, pesanTerlaluBesar } from "./cek-berkas.ts";

const MB = 1024 * 1024;
const berkas = (isi, nama) => new File([isi], nama);
const PDF = "%PDF-1.7\n%Catatan kuliah\n";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);

test("PDF, PNG, dan JPG diterima dari isinya, apa pun ekstensinya (AB-03, NF-14)", async () => {
  assert.deepEqual(await cekBerkas(berkas(PDF, "normalisasi.pdf")), { ok: true, tipe: "pdf" });
  assert.deepEqual(await cekBerkas(berkas(PNG, "diagram.PNG")), { ok: true, tipe: "png" });
  assert.deepEqual(await cekBerkas(berkas(JPG, "foto.jpeg")), { ok: true, tipe: "jpg" });
  assert.deepEqual(await cekBerkas(berkas(JPG, "foto.jfif")), { ok: true, tipe: "jpg" });
});

test("tepat 10 MB diterima, lebih satu byte ditolak", async () => {
  const pas = new Uint8Array(MAKS_UKURAN_BERKAS);
  pas.set(new TextEncoder().encode(PDF));
  assert.equal(MAKS_UKURAN_BERKAS, 10_485_760);
  assert.equal((await cekBerkas(berkas(pas, "pas.pdf"))).ok, true);
  const lebih = await cekBerkas(new File([pas, new Uint8Array(1)], "lebih.pdf"));
  assert.equal(lebih.ok, false);
  assert.match(lebih.pesan, /^Ukuran berkas 10,1 MB melebihi batas 10 MB\./);
});

test("pesan ukuran seperti contoh di SKPL 6.1", () => {
  assert.match(pesanTerlaluBesar(14 * MB), /^Ukuran berkas 14 MB melebihi batas 10 MB\./);
  assert.match(pesanTerlaluBesar(12.34 * MB), /^Ukuran berkas 12,4 MB /);
});

test("pesan format menyebut penyebabnya", async () => {
  const pesan = async (isi, nama) => {
    const r = await cekBerkas(berkas(isi, nama));
    assert.equal(r.ok, false);
    return r.pesan;
  };
  assert.match(await pesan("ini cuma teks biasa", "tugas.pdf"), /“tugas\.pdf” berakhiran \.pdf, tetapi isinya bukan PDF, JPG, atau PNG/);
  assert.match(await pesan("PK\x03\x04 isi word", "Laporan Akhir.DOCX"), /^Format \.docx tidak didukung/);
  assert.match(await pesan("tanpa ekstensi", "catatan"), /^Format berkas ini tidak didukung/);
  assert.match(await pesan("", "kosong.pdf"), /“kosong\.pdf” kosong \(0 byte\)/);
});

test("folder atau berkas yang sudah dipindah tidak dianggap salah format", async () => {
  const hilang = berkas(PDF, "Kuliah");
  hilang.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException("", "NotReadableError")) });
  const r = await cekBerkas(hilang);
  assert.equal(r.ok, false);
  assert.match(r.pesan, /tidak bisa dibaca/);
});

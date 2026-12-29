import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import "./uji/db.mjs"; // membuat Node paham impor tanpa ekstensi di berkas.ts
import { deteksiTipeBerkas, MAKS_UKURAN_BERKAS } from "./cek-berkas.ts";
import { namaDariHeader } from "./pratinjau.ts";
import { periksa, SKEMA } from "./validasi.ts";

const {
  bacaBerkas,
  bersihkanNamaBerkas,
  buatKunciBerkas,
  hapusBerkas,
  headerDisposition,
  lokasiBerkasAman,
  pakaiVercelBlob,
  rootPenyimpanan,
  simpanBerkas,
  validasiDanProsesBerkas,
} = await import("./berkas.ts");

const tmpStorage = mkdtempSync(path.join(os.tmpdir(), "camat-berkas-test-"));
const prevStorageDir = process.env.STORAGE_DIR;
process.env.STORAGE_DIR = tmpStorage;

after(() => {
  if (prevStorageDir === undefined) delete process.env.STORAGE_DIR;
  else process.env.STORAGE_DIR = prevStorageDir;
  rmSync(tmpStorage, { recursive: true, force: true });
});

test("deteksiTipeBerkas memeriksa magic bytes, bukan ekstensi (AB-03, NF-14)", () => {
  assert.equal(deteksiTipeBerkas(Buffer.from("%PDF-1.7\n1 0 obj\n")), "pdf");
  assert.equal(
    deteksiTipeBerkas(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])),
    "png",
  );
  assert.equal(
    deteksiTipeBerkas(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46])),
    "jpg",
  );
  // Berkas HTML/teks/ELF yang menyamar tetap ditolak
  assert.equal(deteksiTipeBerkas(Buffer.from("<html><script>alert(1)</script></html>")), null);
  assert.equal(deteksiTipeBerkas(Buffer.from("GIF89a123456")), null);
  assert.equal(deteksiTipeBerkas(Buffer.alloc(3)), null);
});

test("validasiDanProsesBerkas menolak berkas kosong, > 10 MB, dan ekstensi palsu", async () => {
  const kosong = new File([], "kosong.pdf", { type: "application/pdf" });
  const rKosong = await validasiDanProsesBerkas(kosong);
  assert.equal(rKosong.ok, false);
  assert.equal(rKosong.status, 400);

  const terlaluBesar = new File(
    [Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(MAKS_UKURAN_BERKAS + 1)])],
    "besar.pdf",
    { type: "application/pdf" },
  );
  const rBesar = await validasiDanProsesBerkas(terlaluBesar);
  assert.equal(rBesar.ok, false);
  assert.equal(rBesar.status, 413);
  assert.match(rBesar.pesan, /melebihi batas 10 MB/i);

  const palsu = new File([Buffer.from("<h1>bukan pdf</h1>")], "materi.pdf", {
    type: "application/pdf",
  });
  const rPalsu = await validasiDanProsesBerkas(palsu);
  assert.equal(rPalsu.ok, false);
  assert.equal(rPalsu.status, 400);
});

test("validasiDanProsesBerkas menyimpan PDF apa adanya tanpa kompresi (SKPL-F-08)", async () => {
  const isiPdf = Buffer.from("%PDF-1.7\n%Catatan kuliah asli\n%%EOF\n");
  const file = new File([isiPdf], "normalisasi-3nf.pdf", { type: "application/pdf" });
  const hasil = await validasiDanProsesBerkas(file);
  assert.equal(hasil.ok, true);
  assert.equal(hasil.tipe, "pdf");
  assert.equal(hasil.terkompresi, false);
  assert.deepEqual(hasil.buffer, isiPdf);
  assert.equal(hasil.namaAsli, "normalisasi-3nf.pdf");
});

test("validasiDanProsesBerkas mengompresi dan mengecilkan dimensi gambar JPG/PNG besar (SKPL-F-08)", async () => {
  // Buat gambar JPEG besar 3000x2000 yang melebihi batas dimensi 2400px
  const rawJpg = await sharp({
    create: {
      width: 3000,
      height: 2000,
      channels: 3,
      background: { r: 245, g: 242, b: 235 },
    },
  })
    .jpeg({ quality: 100 })
    .toBuffer();

  const fileJpg = new File([new Uint8Array(rawJpg)], "foto-catatan.jpeg", { type: "image/jpeg" });
  const hasilJpg = await validasiDanProsesBerkas(fileJpg);
  assert.equal(hasilJpg.ok, true);
  assert.equal(hasilJpg.tipe, "jpg");
  assert.equal(hasilJpg.terkompresi, true);
  assert.equal(deteksiTipeBerkas(hasilJpg.buffer), "jpg");
  const metaJpg = await sharp(hasilJpg.buffer).metadata();
  assert.ok((metaJpg.width ?? 9999) <= 2400);
  assert.ok((metaJpg.height ?? 9999) <= 2400);

  // Gambar PNG valid (< 10 MB) juga terkompresi jauh lebih kecil
  const rawPng = await sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();

  const filePng = new File([new Uint8Array(rawPng)], "diagram.png", { type: "image/png" });
  const hasilPng = await validasiDanProsesBerkas(filePng);
  assert.equal(hasilPng.ok, true);
  assert.equal(hasilPng.tipe, "png");
  assert.equal(hasilPng.terkompresi, true);
  assert.ok(hasilPng.ukuranByte < hasilPng.ukuranAsliByte);
});

test("validasiDanProsesBerkas menolak berkas gambar rusak", async () => {
  const rusak = new File(
    [Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00, 0xde, 0xad, 0xbe, 0xef])],
    "rusak.jpg",
    { type: "image/jpeg" },
  );
  const hasil = await validasiDanProsesBerkas(rusak);
  assert.equal(hasil.ok, false);
  assert.equal(hasil.status, 400);
});

test("penyimpanan berkas aman dari path traversal dan mendukung simpan/baca/hapus", async () => {
  assert.throws(() => lokasiBerkasAman("../../etc/passwd"), /tidak valid/i);
  assert.equal(bersihkanNamaBerkas('../"rahasia"\r\n.pdf', "pdf"), "rahasia.pdf");
  // NUL ditolak kolom teks PostgreSQL
  assert.equal(bersihkanNamaBerkas("bab\u0000 1\u0007\u007f\u0085.pdf", "pdf"), "bab 1.pdf");

  const kunci = buatKunciBerkas("catatan-uji", "pdf");
  const data = Buffer.from("%PDF-1.7\nHalo\n");
  await simpanBerkas(kunci, data);
  const dibaca = await bacaBerkas(kunci);
  assert.deepEqual(dibaca, data);
  await hapusBerkas(kunci);
  assert.equal(await bacaBerkas(kunci), null);
});

test("nama berkas dengan huruf apa pun bisa dikirim dan sampai utuh (SKPL-F-12, F-13)", () => {
  for (const nama of ["catatan.pdf", "Bab 1 – “ERD”.pdf", "数据库.pdf", "Catatan 📚.pdf", "o'neil (2).pdf"]) {
    const header = headerDisposition("attachment", nama);
    assert.equal(new Headers({ "Content-Disposition": header }).get("Content-Disposition"), header);
    assert.equal(namaDariHeader(header), nama);
  }
  // nama yang terpotong di tengah emoji tetap bisa dikirim
  assert.doesNotThrow(() => new Headers({ "Content-Disposition": headerDisposition("inline", "Catatan \ud83d.pdf") }));
});

test("validasi SKEMA.catatanBerkas & editCatatan menegakkan batas SKPL-F-06 dan F-07", () => {
  const ok = periksa(SKEMA.catatanBerkas, {
    matkul: "sistem-basis-data-ti",
    judul: "Ringkasan Normalisasi 1NF sampai BCNF",
    deskripsi: "Contoh kasus lengkap transaksi toko.",
    tahunAjaran: "2025/2026",
    tag: "SQL, Normalisasi, BCNF",
    pernyataanKaryaSendiri: "true",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.data.pertemuan, 1);
  assert.equal(ok.data.pernyataanKaryaSendiri, true);

  const gagal = periksa(SKEMA.catatanBerkas, {
    matkul: "sistem-basis-data-ti",
    judul: "A".repeat(121),
    deskripsi: "B".repeat(501),
    tahunAjaran: "2025/2027",
    pernyataanKaryaSendiri: "false",
  });
  assert.equal(gagal.ok, false);
  assert.deepEqual(
    Object.keys(gagal.galat).sort(),
    ["deskripsi", "judul", "pernyataanKaryaSendiri", "tahunAjaran"],
  );

  const editParsial = periksa(SKEMA.editCatatan, { judul: "Judul Diperbarui" }, true);
  assert.equal(editParsial.ok, true);
  assert.deepEqual(editParsial.data, { judul: "Judul Diperbarui" });
});

test("penyimpanan berkas mendukung mode Vercel (/tmp fallback dan Vercel Blob)", () => {
  const prevDir = process.env.STORAGE_DIR;
  const prevVercel = process.env.VERCEL;
  const prevBlob = process.env.BLOB_READ_WRITE_TOKEN;
  try {
    delete process.env.STORAGE_DIR;
    process.env.VERCEL = "1";
    assert.equal(rootPenyimpanan(), path.join(os.tmpdir(), "catatan-matkul", "berkas"));

    delete process.env.BLOB_READ_WRITE_TOKEN;
    assert.equal(pakaiVercelBlob(), false);
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_uji";
    assert.equal(pakaiVercelBlob(), true);
  } finally {
    if (prevDir === undefined) delete process.env.STORAGE_DIR;
    else process.env.STORAGE_DIR = prevDir;
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevBlob === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
    else process.env.BLOB_READ_WRITE_TOKEN = prevBlob;
  }
});

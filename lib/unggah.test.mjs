import { mock, test } from "node:test";
import assert from "node:assert/strict";
import "./uji/db.mjs"; // membuat Node paham impor tanpa ekstensi di unggah.ts

const { daftarTahunAjaran, periksaIsian, susunData, unggahCatatan } = await import("./unggah.ts");
const { periksa, SKEMA } = await import("./validasi.ts");

const isian = (ubah = {}) => ({
  judul: "Normalisasi sampai 3NF",
  semester: "3",
  matkul: "sistem-basis-data-ti",
  tahunAjaran: "2026/2027",
  pertemuan: "",
  deskripsi: "",
  tag: "",
  pernyataanKaryaSendiri: true,
  ...ubah,
});
const PDF = new File(["%PDF-1.7\nisi"], "normalisasi.pdf", { type: "application/pdf" });

test("tahun ajaran berganti di bulan Agustus menurut waktu Jakarta", () => {
  assert.deepEqual(daftarTahunAjaran(new Date("2026-12-28T10:00:00Z"), 3), ["2026/2027", "2025/2026", "2024/2025"]);
  assert.equal(daftarTahunAjaran(new Date("2026-07-31T16:59:00Z"))[0], "2025/2026");
  assert.equal(daftarTahunAjaran(new Date("2026-07-31T17:00:00Z"))[0], "2026/2027");
  assert.equal(daftarTahunAjaran(new Date("2026-12-28")).length, 8);
  for (const tahunAjaran of daftarTahunAjaran(new Date()))
    assert.ok(periksa(SKEMA.editCatatan, { tahunAjaran }, true).ok, tahunAjaran);
});

test("isian lengkap lolos, yang opsional boleh kosong", () => {
  assert.deepEqual(periksaIsian(isian()), {});
  assert.deepEqual(periksaIsian(isian({ pertemuan: "16", deskripsi: "d".repeat(500), tag: "SQL, JOIN" })), {});
});

test("setiap kolom wajib yang kosong ditandai (UC-07)", () => {
  const g = periksaIsian(isian({ judul: "  ", semester: "", matkul: "", tahunAjaran: "", pernyataanKaryaSendiri: false }));
  assert.deepEqual(Object.keys(g).sort(), ["judul", "matkul", "pernyataanKaryaSendiri", "semester", "tahunAjaran"]);
  assert.equal(g.judul, "Isi judulnya dulu.");
});

test("mengubah keterangan saja tidak menanyakan pernyataan lagi, dan dikirim sebagai PATCH (SKPL-F-07)", async () => {
  const lama = isian({ pernyataanKaryaSendiri: false });
  assert.deepEqual(periksaIsian(lama, false), {});
  assert.deepEqual(Object.keys(periksaIsian(lama)), ["pernyataanKaryaSendiri"]);
  const data = susunData(lama, null);
  assert.equal(data.has("berkas"), false);

  const xhr = siapkanXhr();
  const hasil = unggahCatatan(data, { onProgres: () => {}, batal: new AbortController().signal, ubah: "erd-1a2b3c" });
  assert.deepEqual([xhr.metode, xhr.url], ["PATCH", "/api/catatan/erd-1a2b3c"]);
  xhr.jawab(200, { id: "erd-1a2b3c", status: "Disetujui" });
  assert.deepEqual(await hasil, { ok: true, status: "Disetujui" });
});

test("batas panjang judul, deskripsi, dan tag", () => {
  assert.match(periksaIsian(isian({ judul: "ERD" })).judul, /5–120 karakter/);
  assert.ok(periksaIsian(isian({ judul: "j".repeat(121) })).judul);
  assert.match(periksaIsian(isian({ deskripsi: "d".repeat(501) })).deskripsi, /500/);
  assert.ok(periksaIsian(isian({ tag: "1,2,3,4,5,6,7,8,9" })).tag);
});

test("data yang dikirim memakai nama kolom API", () => {
  const d = susunData(isian({ tag: "SQL, JOIN" }), PDF);
  assert.equal(d.get("berkas").name, "normalisasi.pdf");
  assert.equal(d.get("pernyataanKaryaSendiri"), "true");
  assert.deepEqual([d.get("matkul"), d.get("tahunAjaran"), d.get("semester"), d.get("tag")], [
    "sistem-basis-data-ti", "2026/2027", "3", "SQL, JOIN",
  ]);
});

test("deskripsi 500 karakter yang berbaris-baris tetap lolos di server", async () => {
  const deskripsi = `${"a".repeat(250)}\n${"b".repeat(249)}`;
  assert.deepEqual(periksaIsian(isian({ deskripsi })), {});
  const kiriman = new Request("http://localhost", { method: "POST", body: susunData(isian({ deskripsi }), PDF) });
  const diterima = Object.fromEntries(await kiriman.formData());
  assert.equal(diterima.deskripsi.length, 501); // multipart mengubah \n menjadi \r\n
  const r = periksa(SKEMA.catatanBerkas, diterima);
  assert.equal(r.ok && r.data.deskripsi, deskripsi);
});

/** XMLHttpRequest tiruan: tes memutuskan sendiri kapan byte terkirim, jawaban datang, atau koneksi putus. */
function siapkanXhr() {
  const xhr = {
    upload: {},
    open: (metode, url) => Object.assign(xhr, { metode, url }),
    send: (data) => Object.assign(xhr, { data }),
    abort: () => xhr.onabort(),
    kirim: (loaded, total) => xhr.upload.onprogress({ loaded, total }),
    jawab: (status, body) => {
      Object.assign(xhr, { status, responseText: typeof body === "string" ? body : JSON.stringify(body) });
      xhr.onload();
    },
  };
  globalThis.XMLHttpRequest = function () {
    return xhr;
  };
  return xhr;
}
function mulai(berkas = PDF) {
  const xhr = siapkanXhr();
  const progres = [];
  const batal = new AbortController();
  const hasil = unggahCatatan(susunData(isian(), berkas), { onProgres: (p) => progres.push(p), batal: batal.signal });
  return { xhr, progres, batal, hasil };
}

test("progres mengikuti byte yang benar-benar terkirim", async () => {
  const { xhr, progres, hasil } = mulai();
  assert.deepEqual([xhr.metode, xhr.url], ["POST", "/api/catatan"]);
  xhr.kirim(40, 100);
  xhr.kirim(100, 100);
  xhr.upload.onload();
  xhr.jawab(201, { id: "normalisasi-1a2b3c", status: "Menunggu" });
  assert.deepEqual(await hasil, { ok: true, status: "Menunggu" });
  assert.deepEqual(progres, [{ terkirim: 40, total: 100 }, { terkirim: 100, total: 100 }, null]);
});

test("penolakan server: galat per kolom, sesi habis, dan jawaban yang bukan dari API", async () => {
  const jawaban = async (status, body) => {
    const { xhr, hasil } = mulai();
    xhr.jawab(status, body);
    return hasil;
  };
  const kolom = await jawaban(400, { pesan: "Periksa lagi isian yang belum benar.", galat: { matkul: "Mata kuliah ini sudah tidak aktif." } });
  assert.equal(kolom.alasan, "ditolak");
  assert.deepEqual(kolom.galat, { matkul: "Mata kuliah ini sudah tidak aktif." });
  assert.equal((await jawaban(401, { pesan: "Masuk dulu." })).alasan, "sesi");
  assert.equal((await jawaban(403, { pesan: "Verifikasi emailmu dulu." })).pesan, "Verifikasi emailmu dulu.");
  assert.match((await jawaban(413, "<html>Request Entity Too Large</html>")).pesan, /terlalu besar/);
  assert.match((await jawaban(500, "")).pesan, /kode 500/);
  assert.equal((await jawaban(200, "<html>halaman login wifi</html>")).ok, false);
});

test("koneksi putus: pesannya berbeda sebelum dan sesudah semua byte terkirim", async () => {
  const a = mulai();
  a.xhr.kirim(40, 100);
  a.xhr.onerror();
  const sebelum = await a.hasil;
  assert.equal(sebelum.alasan, "putus");
  assert.match(sebelum.pesan, /sebelum berkasnya terkirim semua.*masih ada di sini/);

  const b = mulai();
  b.xhr.upload.onload();
  b.xhr.onerror();
  assert.match((await b.hasil).pesan, /belum pasti catatanmu tersimpan/);
});

test("koneksi macet dianggap putus setelah satu menit tanpa kemajuan", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { xhr, hasil } = mulai();
    let selesai = false;
    hasil.then(() => (selesai = true));
    for (let i = 1; i <= 3; i++) {
      mock.timers.tick(59_000);
      xhr.kirim(i, 100); // lambat tetapi masih jalan: jangan diputus
    }
    await Promise.resolve();
    assert.equal(selesai, false);
    mock.timers.tick(60_000);
    assert.equal((await hasil).alasan, "putus");
  } finally {
    mock.timers.reset();
  }
});

test("dibatalkan pengguna bukan koneksi putus", async () => {
  const { batal, hasil } = mulai();
  batal.abort();
  assert.equal((await hasil).alasan, "batal");
});

test("berkas yang diubah setelah dipilih diminta dipilih ulang, bukan diulang terus", async () => {
  const berubah = new File(["%PDF-1.7\nisi"], "berubah.pdf");
  const { xhr, hasil } = mulai(berubah);
  const asli = File.prototype.slice;
  File.prototype.slice = () => ({ arrayBuffer: () => Promise.reject(new DOMException("", "NotReadableError")) });
  try {
    xhr.onerror();
    const r = await hasil;
    assert.equal(r.alasan, "ditolak");
    assert.match(r.galat.berkas, /“berubah\.pdf” berubah atau dipindah/);
  } finally {
    File.prototype.slice = asli;
  }
});

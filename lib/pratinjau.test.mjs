import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { ambilBerkas, gagalPdf, halamanDibaca, lebarKanvas, namaDariHeader } from "./pratinjau.ts";

const URL_BERKAS = "/api/catatan/x/berkas";
const jawab = (fn) => mock.method(globalThis, "fetch", async (...a) => fn(...a));
afterEach(() => mock.reset());

/** Jawaban yang datang sepotong-sepotong; `akhir` menentukan bagaimana ujungnya. */
const mengalir = (potongan, akhir = (c) => c.close()) =>
  new Response(
    new ReadableStream({
      start(c) {
        for (const p of potongan) c.enqueue(new TextEncoder().encode(p));
        akhir(c);
      },
    }),
    { headers: { "content-type": "application/pdf", "content-disposition": "inline; filename=\"a.pdf\"; filename*=UTF-8''Bab%201%20%E2%80%93%20ERD.pdf" } },
  );

test("berkas yang utuh dikembalikan beserta jenis, nama asli, dan kemajuannya", async () => {
  const fetch = jawab(() => mengalir(["%PDF", "-1.7"]));
  const kemajuan = [];
  const h = await ambilBerkas(URL_BERKAS, { onProgres: (n) => kemajuan.push(n) });
  assert.equal(h.ok, true);
  assert.equal(await h.blob.text(), "%PDF-1.7");
  assert.equal(h.blob.type, "application/pdf");
  assert.equal(h.nama, "Bab 1 – ERD.pdf");
  assert.deepEqual(kemajuan, [4, 8]);
  assert.equal(fetch.mock.calls[0].arguments[1].cache, "default");
});

test("admin selalu mengambil berkas terbaru, bukan dari cache peramban (AB-02)", async () => {
  const fetch = jawab(() => mengalir(["x"]));
  await ambilBerkas(URL_BERKAS, { segar: true });
  assert.equal(fetch.mock.calls[0].arguments[1].cache, "no-store");
});

test("setiap kegagalan punya alasannya sendiri dan tidak pernah melempar", async () => {
  const alasan = async (fn, opsi) => {
    jawab(fn);
    const h = await ambilBerkas(URL_BERKAS, opsi);
    mock.reset();
    assert.equal(h.ok, false);
    assert.ok(h.pesan);
    return h.alasan;
  };
  assert.equal(await alasan(() => new Response(null, { status: 401 })), "sesi");
  assert.equal(await alasan(() => new Response(null, { status: 404 })), "hilang");
  assert.equal(await alasan(() => new Response(null, { status: 500 })), "server");
  assert.equal(await alasan(() => Promise.reject(new TypeError("Failed to fetch"))), "putus");
  // terputus di tengah jalan: yang sudah diterima tidak dianggap berkas utuh
  assert.equal(await alasan(() => mengalir(["%PDF"], (c) => c.error(new TypeError("network error")))), "putus");

  const batal = new AbortController();
  const h = alasan((_, { signal }) => new Promise((_, tolak) => signal.addEventListener("abort", () => tolak(signal.reason))), {
    batal: batal.signal,
  });
  batal.abort();
  assert.equal(await h, "batal");
});

test("koneksi yang macet dianggap putus setelah 60 detik tanpa kemajuan", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  let aliran;
  jawab((_, { signal }) => {
    const r = mengalir([], (c) => (aliran = c));
    signal.addEventListener("abort", () => aliran.error(signal.reason));
    return r;
  });
  const diterima = Promise.withResolvers();
  const h = ambilBerkas(URL_BERKAS, { onProgres: diterima.resolve });
  await new Promise(setImmediate);
  mock.timers.tick(59_000);
  aliran.enqueue(new Uint8Array(1)); // masih ada kemajuan: hitungannya mulai lagi
  await diterima.promise;
  mock.timers.tick(59_000);
  let selesai = false;
  h.then(() => (selesai = true));
  await new Promise(setImmediate);
  assert.equal(selesai, false);
  mock.timers.tick(1_000);
  assert.equal((await h).alasan, "putus");
});

test("nama dari Content-Disposition", () => {
  assert.equal(namaDariHeader(null), "");
  assert.equal(namaDariHeader('attachment; filename="catatan.pdf"'), "catatan.pdf");
  assert.equal(namaDariHeader("attachment; filename=\"c.pdf\"; filename*=UTF-8''%E0%A4%A"), "c.pdf"); // kode rusak
});

test("PDF terkunci dan rusak dibedakan dari pustaka yang gagal dimuat", () => {
  const e = (name) => Object.assign(new Error("x"), { name });
  assert.equal(gagalPdf(e("PasswordException")).alasan, "terkunci");
  assert.equal(gagalPdf(e("InvalidPDFException")).alasan, "rusak");
  assert.equal(gagalPdf(e("ChunkLoadError")).alasan, "putus");
  assert.equal(gagalPdf(undefined).alasan, "putus");
});

test("halaman digambar setajam layar, tetapi kanvasnya dibatasi supaya memori HP aman", () => {
  assert.equal(lebarKanvas(300, Math.SQRT2, 3), 900);
  for (const [lebar, rasio] of [[2700, Math.SQRT2], [2700, 0.3], [900, 40]]) {
    const w = lebarKanvas(lebar, rasio, 3);
    assert.ok(w < lebar * 3 && w * w * rasio <= 8_000_000, `${lebar}x${rasio}`);
  }
});

test("nomor halaman mulai dari 1 dan berakhir di halaman terakhir, walau beberapa slide terlihat sekaligus", () => {
  const susun = (jumlah, tinggi, clientHeight) => {
    const bawah = Array.from({ length: jumlah }, (_, i) => 8 + (i + 1) * (tinggi + 12) - 12);
    const scrollHeight = Math.max(clientHeight, bawah.at(-1) + 8);
    return (scrollTop) => halamanDibaca(bawah, { scrollTop, scrollHeight, clientHeight });
  };
  // 30 slide di HP: tiga slide muat sekaligus
  const slide = susun(30, 161, 503);
  const ujung = 8 + 30 * 173 - 12 + 8 - 503;
  assert.deepEqual([slide(-40), slide(0), slide(1), slide(ujung), slide(ujung + 40)], [1, 1, 1, 30, 30]);
  const urut = Array.from({ length: ujung + 1 }, (_, y) => slide(y));
  assert.ok(urut.every((n, y) => y === 0 || n === urut[y - 1] || n === urut[y - 1] + 1), "tidak melompat atau mundur");
  // halaman yang disebut selalu sedang terlihat
  assert.ok(urut.every((n, y) => 8 + (n - 1) * 173 < y + 503 && 8 + n * 173 - 12 > y));
  assert.equal(susun(2, 100, 800)(0), 1); // semuanya muat, tidak bisa digulir
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { jalurAman, urlDaftar, urlMasuk } from "./lanjut.ts";

test("jalurAman menerima jalur di situs ini apa adanya", () => {
  for (const s of ["/", "/kirim", "/kirim?matkul=basis-data", "/catatan/abc-1/ubah", "/akun#sandi"]) {
    assert.equal(jalurAman(s), s);
  }
});

test("jalurAman menolak semua yang bisa keluar dari situs ini", () => {
  const jahat = [
    "",
    null,
    undefined,
    "kirim",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "/kirim\\..\\x",
    "http://evil.com",
    "https://evil.com/kirim",
    "javascript:alert(1)",
    " /kirim",
    "/\t/evil.com",
    "/\n/evil.com",
    "/kirim\r\n",
    "/a\u0000b",
    // titik-titik yang setelah diringkas peramban menjadi //evil.com
    "/.//evil.com",
    "/a/..//evil.com",
    "/%2e//evil.com",
  ];
  for (const s of jahat) assert.equal(jalurAman(s), null, JSON.stringify(s));
});

test("urlMasuk membawa jalur yang aman, selain itu /masuk polos", () => {
  assert.equal(urlMasuk(), "/masuk");
  assert.equal(urlMasuk("//evil.com"), "/masuk");
  assert.equal(urlMasuk("/kirim"), "/masuk?lanjut=%2Fkirim");
  const tujuan = "/kirim?matkul=basis-data&x=1";
  assert.equal(new URL(urlMasuk(tujuan), "http://situs").searchParams.get("lanjut"), tujuan);
});

test("urlDaftar menjaga tujuan yang sama dengan urlMasuk", () => {
  assert.equal(urlDaftar(null), "/daftar");
  assert.equal(urlDaftar("https://evil.com"), "/daftar");
  assert.equal(urlDaftar("/kirim"), "/daftar?lanjut=%2Fkirim");
});

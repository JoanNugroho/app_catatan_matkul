import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAngka, formatTanggal, formatUkuran, labelProdi } from "./format.ts";

test("labelProdi melewati bagian yang belum diisi akun lama", () => {
  assert.equal(labelProdi({ prodi: "Teknik Informatika", angkatan: 2023 }), "Teknik Informatika ’23");
  assert.equal(labelProdi({ prodi: "Sistem Informasi", angkatan: 0 }), "Sistem Informasi");
  assert.equal(labelProdi({ prodi: "", angkatan: 2005 }), "’05");
  assert.equal(labelProdi({ prodi: "", angkatan: 0 }), "");
});

test("angka dan tanggal", () => {
  assert.deepEqual([0, 999, 1000, 1240].map(formatAngka), ["0", "999", "1rb", "1,2rb"]);
  assert.equal(formatTanggal("2026-12-02"), "2 Des 2026");
});

test("ukuran berkas", () => {
  const MB = 1024 * 1024;
  assert.deepEqual([1, 850 * 1024, 1000 * 1024, 4.23 * MB, 10 * MB].map(formatUkuran), ["1 KB", "850 KB", "1 MB", "4,2 MB", "10 MB"]);
});

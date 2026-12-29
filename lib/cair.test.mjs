import test from "node:test";
import assert from "node:assert/strict";
import { arahkan, bentukAtas, bentukSisi, gerakkan, JEDA_SUSUL, LUAR, px, tenang, tepiDi, TITIK } from "./cair.ts";

/** Jalankan tepi menuju `dasar` selama `detik`, lalu kembalikan tepinya. */
function jalankan(tepi, dasar, detik, asal = 0.8, jeda = 0) {
  for (let t = 0; t < detik; t += 1 / 60) {
    arahkan(tepi, dasar, 1 / 60, t, asal, jeda);
    gerakkan(tepi, 1 / 60);
  }
  return tepi;
}

test("tepi berhenti persis di bentuk diamnya, jadi tidak melompat saat animasi dilepas", () => {
  const tepi = jalankan(tepiDi(500), 1000, 3);
  assert.ok(tenang(tepi));
  tepiDi(1000).x.forEach((x, i) => assert.ok(Math.abs(x - tepi.x[i]) < 0.6));
});

test("panel menutupi seluruh kartu sebelum tepi belakangnya masuk", () => {
  const W = 1040;
  const kanan = tepiDi(W / 2);
  const kiri = tepiDi(-LUAR);
  let tertutup = false;
  for (let t = 0; t < 3; t += 1 / 60) {
    arahkan(kanan, W + LUAR, 1 / 60, t, 0.8);
    arahkan(kiri, W / 2, 1 / 60, t, 0.8, JEDA_SUSUL);
    gerakkan(kanan, 1 / 60);
    gerakkan(kiri, 1 / 60);
    if (Math.min(...kanan.x) >= W && Math.max(...kiri.x) <= 0) tertutup = true;
    kanan.x.forEach((x, i) => assert.ok(x > kiri.x[i], "tepi kiri dan kanan tidak pernah bersilangan"));
  }
  assert.ok(tertutup);
});

test("tepi menggembung dari titik yang diklik", () => {
  const tepi = jalankan(tepiDi(500), 1000, 0.15, 0.4);
  const maju = tepi.x.map((x, i) => x - tepiDi(500).x[i]);
  const puncak = maju.indexOf(Math.max(...maju)) / (TITIK - 1);
  assert.ok(Math.abs(puncak - 0.4) < 0.08, `puncak di ${puncak}`);
  assert.ok(maju[TITIK - 1] < 1, "ujung yang jauh belum berangkat");
});

test("bingkai yang tersendat tidak membuat tepinya meledak", () => {
  const tepi = tepiDi(500);
  for (let i = 0; i < 200; i++) {
    arahkan(tepi, 1000, 0.5, i * 0.5, 0.5);
    gerakkan(tepi, 0.5);
    assert.ok(tepi.x.every((x) => x > 0 && x < 1500));
  }
});

test("bentuk panel memakai semua titik di kedua tepinya", () => {
  const t = tepiDi(100);
  assert.equal(bentukSisi(px(t.x), px(t.x)).split(",").length, TITIK * 2);
  assert.equal(bentukAtas(t.x).split(",").length, TITIK + 2);
});

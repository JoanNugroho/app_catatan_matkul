import test from "node:test";
import assert from "node:assert/strict";
import { gelinding, jalurKaret, LAMA_TARIK, lepas, lontarkan, tarik, terbang, TITIK_PX, turun } from "./ketapel.ts";

const deret = (n, w = 9) => Array.from({ length: n }, (_, i) => ({ x: 14 + w * (i + 0.5), y: -22, vx: 0, vy: 0 }));

test("karet lurus sebelum ditarik, runcing di tengah saat penuh, dan ujungnya tidak bergeser", () => {
  assert.equal(turun(tarik(0, 60), 0.5), 0);
  const penuh = tarik(LAMA_TARIK - 0.05, 60);
  assert.ok(turun(penuh, 0.5) > 55 && turun(penuh, 0.25) < turun(penuh, 0.5) * 0.6);
  assert.deepEqual([turun(penuh, 0), turun(penuh, 1)], [0, 0].map((n) => n * penuh.dalam));
  assert.ok(jalurKaret(penuh).startsWith("M0 0.00L"));
});

test("setelah dilepas karetnya melecut ke atas lalu diam", () => {
  assert.ok(Math.min(...Array.from({ length: 12 }, (_, i) => lepas(i / 120, 60).dalam)) < -20);
  assert.ok(Math.abs(lepas(0.6, 60).dalam) < 0.5);
});

test("titik berkumpul di tengah, tetap di atas karet, dan tidak saling menumpuk", () => {
  for (const n of [1, 8, 40]) {
    const titik = deret(n);
    for (let t = 0; t < LAMA_TARIK; t += 1 / 60) gelinding(titik, tarik(t, 60), 420, 1 / 60);
    const k = tarik(LAMA_TARIK, 60);
    const tengah = titik.reduce((a, d) => a + d.x, 0) / n;
    if (n < 40) assert.ok(Math.abs(tengah - 210) < 90, `${n} titik di ${tengah}`);
    for (const d of titik) assert.ok(d.y < turun(k, d.x / 420) + 4 && d.x > 0 && d.x < 420);
    for (let i = 1; i < n; i++) assert.ok(Math.hypot(titik[i].x - titik[0].x, titik[i].y - titik[0].y) > TITIK_PX * 0.5);
  }
});

test("lemparan tidak keluar dari sisi layar dan selalu berakhir", () => {
  for (const lebar of [320, 1440]) {
    for (const b of lontarkan(deret(12), 400).map((o) => ({ ...o, y: 500 }))) {
      let detik = 0;
      while (terbang(b, 1 / 60, lebar, 800)) {
        detik += 1 / 60;
        assert.ok(b.x >= 0 && b.x <= lebar && b.y <= 800);
        assert.ok(detik < 4);
      }
    }
  }
  assert.equal(lontarkan(deret(1), 300)[0].vx, 0);
});

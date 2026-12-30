import { test } from "node:test";
import assert from "node:assert/strict";
import { arahKe, DIAM, kelopak, transformMata } from "./mata.ts";

const angka = (t) => t.match(/-?[\d.]+/g).map(Number);

test("saat diam kedua mata sejajar dan simetris", () => {
  const [kiri, kanan] = [angka(transformMata(-1, DIAM)), angka(transformMata(1, DIAM))];
  assert.equal(kiri[4], -kanan[4]);
  assert.equal(kiri[5], kanan[5]);
});

test("mata bergeser ke arah kursor dan tidak keluar dari bola", () => {
  for (const [dx, dy] of [[900, 0], [-900, 0], [0, 900], [0, -900], [5000, 5000], [-5000, 5000]]) {
    for (const sisi of [-1, 1]) {
      const [, , , , x, y] = angka(transformMata(sisi, arahKe(dx, dy)));
      const [, , , , x0, y0] = angka(transformMata(sisi, { x: 0, y: 0 }));
      if (dx) assert.equal(Math.sign(x - x0), Math.sign(dx));
      if (dy) assert.equal(Math.sign(y - y0), Math.sign(dy));
      assert.ok(Math.hypot(x, y) < 1);
    }
  }
});

test("kursor tepat di tengah berarti menatap lurus", () => {
  const { x, y } = arahKe(0, 0);
  assert.ok(x === 0 && Math.abs(y) === 0);
});

test("kedipan menutup penuh lalu terbuka lagi", () => {
  assert.deepEqual([-1, 0, 70, 180, 5000].map(kelopak), [0, 0, 1, 0, 0]);
});

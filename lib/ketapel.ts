/**
 * Hitungan karet ketapel di bawah isian sandi: garisnya ditarik ke bawah, titik sandinya berkumpul
 * di lekuknya, lalu semuanya terlempar. Dipisah dari komponennya supaya bisa diuji.
 */

/** Garis tengah satu titik sandi, dalam px. */
export const TITIK_PX = 9;
/** Detik dari mulai ditarik sampai dilepas. */
export const LAMA_TARIK = 0.52;
const JARI = TITIK_PX / 2;
const LANGKAH = 1 / 240;
const GRAVITASI = 2300;

const jepit = (min: number, n: number, maks: number) => Math.min(maks, Math.max(min, n));
const halus = (p: number) => p * p * (3 - 2 * p);

/** `dalam`: turunnya garis di tengah (px). `runcing`: 0 lengkung lembut, 1 berbentuk V. */
export type Karet = { dalam: number; runcing: number };

/** Ditarik cepat, lalu tertahan sebentar sambil bergetar menahan beban. */
export function tarik(t: number, maks: number): Karet {
  const p = jepit(0, t / (LAMA_TARIK - 0.12), 1);
  return { dalam: maks * (1 - (1 - p) ** 3) + (p === 1 ? Math.sin(t * 190) * 0.8 : 0), runcing: halus(p) };
}

/** Dilepas: melecut ke atas melewati garis lurus, lalu bergetar seperti senar sampai diam. */
export function lepas(t: number, maks: number): Karet {
  return { dalam: maks * Math.exp(-9 * t) * Math.cos(62 * t), runcing: Math.exp(-14 * t) };
}

/** Turunnya garis di letak `u` (0 kiri, 1 kanan). */
export function turun({ dalam, runcing }: Karet, u: number) {
  const s = jepit(0, u, 1);
  const lengkung = 4 * s * (1 - s);
  const v = 1 - Math.abs(2 * s - 1);
  // ujung V sedikit membulat, seperti karet yang menahan beban
  const tumpul = v - 0.04 * v ** 12;
  return dalam * (lengkung + (tumpul - lengkung) * runcing);
}

/** Garisnya sebagai jalur SVG: x 0 sampai 100, y dalam px. */
export function jalurKaret(k: Karet) {
  return `M${Array.from({ length: 41 }, (_, i) => `${i * 2.5} ${turun(k, i / 40).toFixed(2)}`).join("L")}`;
}

/** Letak titik terhadap ujung kiri garis. */
export type Titik = { x: number; y: number; vx: number; vy: number };

/** Titik lepas menggelinding di atas garis yang turun dan berdesakan di tempat terendahnya. */
export function gelinding(titik: Titik[], karet: Karet, lebar: number, dt: number) {
  const garis = (x: number) => turun(karet, x / lebar) - JARI - 1;
  for (let sisa = Math.min(dt, 0.05); sisa > 1e-6; sisa -= LANGKAH) {
    const h = Math.min(LANGKAH, sisa);
    for (const d of titik) {
      d.vy += 3600 * h;
      d.x = jepit(JARI + 1, d.x + d.vx * h, lebar - JARI - 1);
      d.y += d.vy * h;
      if (d.y < garis(d.x)) continue;
      const miring = (garis(d.x + 1) - garis(d.x - 1)) / 2;
      d.y = garis(d.x);
      d.vy = 0;
      d.vx = (d.vx + miring * 42000 * h) * (1 - 8 * h);
    }
    for (let i = 0; i < titik.length; i++) {
      for (let j = i + 1; j < titik.length; j++) {
        const [a, b] = [titik[i], titik[j]];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const jarak = Math.hypot(dx, dy) || 0.01;
        if (jarak >= TITIK_PX) continue;
        const dorong = (TITIK_PX - jarak) / 2 / jarak;
        a.x -= dx * dorong;
        a.y -= dy * dorong;
        b.x += dx * dorong;
        b.y += dy * dorong;
        const rata = (a.vx + b.vx) / 2;
        a.vx += (rata - a.vx) * 0.3;
        b.vx += (rata - b.vx) * 0.3;
      }
    }
  }
}

/** Titik yang sudah terlempar, dalam px jendela. */
export type Bola = Titik & { besar: number; pantul: number; pudar: number };

/** Dilempar menyebar seperti kipas, yang tengah paling tinggi. `naik` = tinggi lemparan dalam px. */
export function lontarkan(titik: Titik[], naik: number): Bola[] {
  const laju = Math.sqrt(2 * GRAVITASI * naik);
  const tengah = (titik.length - 1) / 2;
  return [...titik]
    .sort((a, b) => a.x - b.x)
    .map((d, i) => {
      const k = tengah ? (i - tengah) / tengah : 0;
      return { x: d.x, y: d.y, vx: k * 230, vy: -laju * (1 - 0.24 * k * k), besar: 1, pantul: 0, pudar: 0 };
    });
}

/** Terbang, memantul di sisi layar dan sekali di dasarnya, lalu memudar. Mengembalikan false kalau sudah habis. */
export function terbang(b: Bola, dt: number, lebar: number, tinggi: number) {
  b.vy += GRAVITASI * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.besar = Math.min(1.9, b.besar + 1.5 * dt);
  const r = JARI * b.besar;
  if (b.x < r) [b.x, b.vx] = [r, Math.abs(b.vx) * 0.6];
  if (b.x > lebar - r) [b.x, b.vx] = [lebar - r, -Math.abs(b.vx) * 0.6];
  if (b.y > tinggi - r && b.vy > 0) {
    b.y = tinggi - r;
    b.vy *= -0.42;
    b.pantul++;
  }
  if (b.pantul) b.pudar += dt;
  return b.pudar < 0.5;
}

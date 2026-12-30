/** Mata ikon profil: dua kapsul di permukaan bola berjari-jari 1. Bolanya diam, hanya pandangannya yang berputar. */

export type Titik = { x: number; y: number };
/** Pandangan saat diam: lurus ke depan, sedikit ke atas. */
export const DIAM: Titik = { x: 0, y: 0.08 };

type V3 = [number, number, number];

/** Putar titik mengikuti arah pandang; x dan y antara -1 dan 1, y positif ke atas. */
function putar([x, y, z]: V3, lihat: Titik): V3 {
  const yaw = lihat.x * 0.92;
  const pitch = -lihat.y * 0.78;
  const y2 = y * Math.cos(pitch) - z * Math.sin(pitch);
  const z2 = y * Math.sin(pitch) + z * Math.cos(pitch);
  return [x * Math.cos(yaw) + z2 * Math.sin(yaw), y2, -x * Math.sin(yaw) + z2 * Math.cos(yaw)];
}

const PANJANG = Math.hypot(0.32, 0.08, 1);
const pusat = (sisi: -1 | 1): V3 => [(sisi * 0.32) / PANJANG, 0.08 / PANJANG, 1 / PANJANG];

/** Transform SVG (y ke bawah) satu mata. `kedip` 0 = terbuka, 1 = tertutup. */
export function transformMata(sisi: -1 | 1, lihat: Titik, kedip = 0) {
  const [ex, ey] = putar(pusat(sisi), lihat);
  const [kx, ky] = putar([1, 0, 0], lihat);
  const [ax, ay] = putar([0, 1, 0], lihat);
  const buka = 1 - 0.88 * kedip;
  return `matrix(${[kx, -ky, -ax * buka, ay * buka, ex, -ey].map((n) => n.toFixed(3)).join(" ")})`;
}

/** Arah pandang dari pusat bola ke kursor (piksel layar, y ke bawah): makin jauh makin menoleh, tidak pernah lewat 1. */
export function arahKe(dx: number, dy: number): Titik {
  const jarak = Math.hypot(dx, dy) + 90;
  return { x: dx / jarak, y: -dy / jarak };
}

/** Kelopak pada `ms` sejak mulai berkedip: menutup, tertahan sebentar, lalu membuka. */
export function kelopak(ms: number) {
  if (ms < 0 || ms >= 180) return 0;
  if (ms < 55) return ms / 55;
  return ms < 100 ? 1 : 1 - (ms - 100) / 80;
}

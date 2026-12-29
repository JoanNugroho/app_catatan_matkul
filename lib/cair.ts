/**
 * Hitungan panel cair di halaman masuk dan daftar. Tepi panel adalah deretan titik yang saling
 * terhubung seperti pegas: didorong ke tempat baru, lalu bergoyang sampai tenang.
 * Dipisah dari komponennya supaya bisa diuji.
 */

export const TITIK = 81;
/** Seberapa jauh (px) tepi disembunyikan di luar kartu, supaya lekuknya tidak mengintip. */
export const LUAR = 90;
/** Tinggi panel saat kartunya satu kolom (HP dan tablet). */
export const TINGGI_ATAS = 176;

/** Jeda (detik) sebelum tepi belakang menyusul, setelah tepi depan sempat menutup kartu. */
export const JEDA_SUSUL = 0.58;

const KAKU = 46;
const REDAM = 7.2;
const RAMBAT = 7000;
const LANGKAH = 1 / 240;

/** Letak titik ke-`i` di sepanjang tepi, 0 sampai 1. */
export const letak = (i: number) => i / (TITIK - 1);

/** Lekuk tepi saat tenang, dalam px. */
export const lekuk = (u: number, besar = 1) => besar * (17 * Math.sin(u * 6.4 + 0.4) + 6 * Math.sin(u * 12.5 + 2));

export type Tepi = { x: number[]; v: number[]; tuju: number[]; lekuk: number[] };

export function tepiDi(dasar: number, besar = 1): Tepi {
  const l = Array.from({ length: TITIK }, (_, i) => lekuk(letak(i), besar));
  const x = l.map((n) => dasar + n);
  return { x, v: x.map(() => 0), tuju: [...x], lekuk: l };
}

/**
 * Arahkan tepi ke `dasar`. Titik di dekat `asal` (tempat yang diklik) berangkat duluan, sehingga
 * tepinya menggembung dari sana. Tujuannya digeser sedikit demi sedikit supaya gelombangnya tidak patah.
 */
export function arahkan(tepi: Tepi, dasar: number, dt: number, detik: number, asal: number, jeda = 0) {
  const laju = 1 - Math.exp(-dt / 0.07);
  for (let i = 0; i < TITIK; i++) {
    if (detik >= jeda + Math.abs(letak(i) - asal) * 0.3) tepi.tuju[i] += (dasar + tepi.lekuk[i] - tepi.tuju[i]) * laju;
  }
}

/**
 * Majukan gerak tepi sejauh `dt` detik. Tarikan antar titik dihitung dari simpangannya terhadap
 * lekuk tenang, jadi tepinya berhenti persis di bentuk diamnya.
 */
export function gerakkan(tepi: Tepi, dt: number) {
  const { x, v, tuju, lekuk: l } = tepi;
  const simpang = (i: number) => x[i] - l[i];
  for (let sisa = Math.min(dt, 0.05); sisa > 1e-6; sisa -= LANGKAH) {
    const h = Math.min(LANGKAH, sisa);
    for (let i = 0; i < TITIK; i++) {
      const tarikan = simpang(Math.max(0, i - 1)) + simpang(Math.min(TITIK - 1, i + 1)) - 2 * simpang(i);
      v[i] += (KAKU * (tuju[i] - x[i]) + RAMBAT * tarikan - REDAM * v[i]) * h;
    }
    for (let i = 0; i < TITIK; i++) x[i] += v[i] * h;
  }
}

export const tenang = (tepi: Tepi) =>
  tepi.v.every((v) => Math.abs(v) < 4) && tepi.x.every((x, i) => Math.abs(x - tepi.tuju[i]) < 0.6);

const bulat = (n: number) => Math.round(n * 10) / 10;

/** Panel di antara tepi kiri dan kanan. `titik` mengubah letak x menjadi ukuran CSS. */
export function bentukSisi(kiri: string[], kanan: string[]) {
  const y = (i: number) => `${bulat(letak(i) * 100)}%`;
  return `polygon(${[...kiri.map((x, i) => `${x} ${y(i)}`), ...kanan.map((x, i) => `${x} ${y(i)}`).reverse()].join(",")})`;
}

/** Panel dari atas kartu sampai tepi bawahnya. */
export function bentukAtas(bawah: number[]) {
  return `polygon(0% 0%,100% 0%,${bawah.map((y, i) => `${bulat(letak(i) * 100)}% ${bulat(y)}px`).reverse().join(",")})`;
}

export const px = (x: number[]) => x.map((n) => `${bulat(n)}px`);

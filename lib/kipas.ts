/** Hitungan gerak kipas poster di halaman Mata Kuliah. Dipisah dari komponennya supaya bisa diuji. */

export const SUDUT = 44;

const jepit = (min: number, n: number, maks: number) => Math.min(maks, Math.max(min, n));

/**
 * Letak poster yang berjarak `d` langkah dari poster tengah (negatif = di kiri).
 * `x` dalam satuan lebar poster, `putar` dalam derajat, `tampak` 0 sampai 1.
 */
export function posisiKipas(d: number) {
  const jarak = Math.abs(d);
  const arah = Math.sign(d);
  const dekat = Math.min(jarak, 1);
  return {
    x: arah * (dekat * 1.08 + Math.max(0, jarak - 1) * 0.45),
    putar: -arah * dekat * SUDUT || 0,
    z: 100 - Math.round(jarak * 10),
    tampak: jepit(0, 6.5 - jarak, 1),
  };
}

/**
 * Kursor di `x` (dari kiri panggung) menunjuk poster ke berapa, dan sejauh apa kipas digeser
 * supaya poster itu berada tepat di bawah kursor.
 */
export function pilihDariKursor(x: number, lebar: number, lebarPoster: number, jumlah: number, sekarang: number) {
  if (jumlah < 2) return { indeks: 0, geser: 0 };
  const tepi = Math.min(lebarPoster / 2 + 32, lebar * 0.45);
  // sedikit poster: jalurnya dipendekkan, kalau tidak kipasnya terlempar ke pinggir layar
  const jalur = Math.min(lebar - 2 * tepi, (jumlah - 1) * lebarPoster * 0.6);
  const letak = jepit(0, (x - lebar / 2) / jalur + 0.5, 1) * (jumlah - 1);
  // baru pindah setelah jelas melewati batas, supaya tidak bolak-balik di antara dua poster
  const indeks = Math.abs(letak - sekarang) > 0.65 ? Math.round(letak) : sekarang;
  return { indeks, geser: (indeks / (jumlah - 1) - 0.5) * jalur };
}

/** Lajur kertas ke-`i` dari `n` saat kertas selebar `lebar` melengkung sebesar `lengkung` radian. */
export function lajurLengkung(i: number, n: number, lebar: number, lengkung: number) {
  const s = ((i + 0.5) / n - 0.5) * lebar;
  if (Math.abs(lengkung) < 1e-4) return { x: 0, z: 0, sudut: 0 };
  const jari = lebar / lengkung;
  const sudut = s / jari;
  return { x: jari * Math.sin(sudut) - s, z: -jari * (1 - Math.cos(sudut)), sudut };
}

/**
 * Isi kipas: yang sudah punya catatan, terbanyak lebih dulu, paling banyak `maks`.
 * Kalau kurang dari `min`, ditambah yang masih kosong. Urutannya tetap seperti daftar asalnya.
 */
export function untukKipas<T extends { jumlahCatatan: number }>(daftar: T[], maks = 15, min = 7): T[] {
  const urut = [...daftar].sort((a, b) => b.jumlahCatatan - a.jumlahCatatan);
  const berisi = urut.filter((m) => m.jumlahCatatan > 0).length;
  const dipilih = new Set(urut.slice(0, Math.min(maks, Math.max(min, berisi))));
  return daftar.filter((m) => dipilih.has(m));
}

/** Lebar rata-rata satu huruf kapital Anton, dibulatkan ke atas (em). */
const LEBAR_HURUF = 0.56;

/**
 * Ukuran judul poster (persen lebar poster) yang terbesar supaya tidak ada kata yang terpotong
 * dan tingginya tidak sampai menimpa gambar di bagian bawah.
 */
export function ukuranJudul(nama: string, lebar = 84, tinggi = 62, maks = 25) {
  const kata = nama.trim().split(/\s+/).map((k) => k.length);
  for (let u = maks; u > 7; u -= 0.5) {
    const muat = lebar / (u * LEBAR_HURUF);
    if (Math.max(...kata) > muat) continue;
    let baris = 1;
    let isi = 0;
    for (const k of kata) {
      if (isi && isi + 1 + k > muat) {
        baris++;
        isi = k;
      } else isi += (isi ? 1 : 0) + k;
    }
    if (baris * u * 1.08 <= tinggi) return u;
  }
  return 7;
}

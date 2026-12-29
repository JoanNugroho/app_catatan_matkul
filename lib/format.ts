import type { MataKuliah, Pengguna } from "./data";

/** Pengubah data jadi teks tampilan. Tanpa dependensi, aman dipakai Client Component. */

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatTanggal(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}

export function formatAngka(n: number) {
  if (n < 1000) return String(n);
  const v = (n / 1000).toFixed(1);
  return `${v.endsWith(".0") ? v.slice(0, -2) : v.replace(".", ",")}rb`;
}

/** Ukuran berkas: "850 KB", "4,2 MB". */
export function formatUkuran(byte: number) {
  const kb = byte / 1024;
  if (kb < 1000) return `${Math.ceil(kb)} KB`;
  return `${(kb / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}

/** `v` berganti setiap fotonya diganti, supaya peramban tidak memakai yang lama. */
export const urlFoto = (username: string, diubah: Date | null) =>
  diubah ? `/api/pengguna/${username}/foto?v=${diubah.getTime()}` : undefined;

export function inisial(nama: string) {
  return nama
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
}

/** "3 SKS", atau "" kalau SKS belum diketahui. */
export function labelSks(m: Pick<MataKuliah, "sks">) {
  return m.sks > 0 ? `${m.sks} SKS` : "";
}

/** "Teknik Informatika ’23". Akun lama bisa belum mengisi prodi ("") atau angkatan (0): bagian itu dilewati. */
export function labelProdi(u: Pick<Pengguna, "prodi" | "angkatan">) {
  return [u.prodi, u.angkatan > 0 && `’${String(u.angkatan).slice(2)}`].filter(Boolean).join(" ");
}

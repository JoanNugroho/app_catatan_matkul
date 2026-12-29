import type { IkonMatkul } from "./data";
import type { Warna } from "./warna";

/**
 * Validasi input API (batas kepercayaan). Tanpa dependensi supaya bisa
 * dipakai route handler, skema Drizzle, dan tes `node --test`.
 * Hanya kunci yang ada di skema yang dikembalikan, jadi field liar
 * seperti `peran` dari klien otomatis dibuang.
 */

export const PERAN = ["mahasiswa", "admin"] as const;
export const WARNA = ["teal", "amber", "rose", "blue", "violet", "coral"] as const satisfies readonly Warna[];
export const IKON = [
  "tree",
  "database",
  "code",
  "network",
  "cpu",
  "math",
  "chart",
  "cursor",
  "book",
  "chat",
  "camera",
  "brain",
] as const satisfies readonly IkonMatkul[];
export const STATUS_CATATAN = ["Menunggu", "Disetujui", "Ditolak", "Disembunyikan", "Dihapus"] as const;
export const KATEGORI_LAPORAN = [
  "hak_cipta",
  "buatan_ai",
  "tidak_pantas",
  "salah_kategori",
  "berkas_rusak",
  "lainnya",
] as const;
export const STATUS_LAPORAN = ["Terbuka", "Ditindaklanjuti", "Ditolak"] as const;

export const AKSI_MODERASI = ["setujui", "tolak", "sembunyikan", "hapus", "pulihkan"] as const;
export const AKSI_LAPORAN = ["tolak", "sembunyikan", "hapus"] as const;
export const JENIS_NOTIFIKASI = [
  "disetujui",
  "ditolak",
  "disembunyikan",
  "dipulihkan",
  "dihapus",
  "laporan_selesai",
  "badge",
] as const;

/** Naikkan setiap kali isi syarat dan ketentuan berubah (SKPL-F-21). */
export const VERSI_SK = "1.0";
export const TIPE_BERKAS = ["pdf", "jpg", "png"] as const;
export const URUTAN_CATATAN = ["terbaru", "rating", "unduhan"] as const;

/** Pesan umum untuk jawaban 400 yang membawa galat per kolom (SKPL 6.1). */
export const PESAN_ISIAN = "Periksa lagi isian yang belum benar.";
const WAJIB = "Wajib diisi.";

// PostgreSQL menolak karakter NUL di kolom teks, jadi harus disaring sebelum sampai ke query
const adaNul = (v: unknown) => [v].flat().some((t) => typeof t === "string" && t.includes("\0"));
export const tanpaNul = (s: string) => s.replaceAll("\0", "");

export type TipeBerkas = (typeof TIPE_BERKAS)[number];
export type UrutanCatatan = (typeof URUTAN_CATATAN)[number];

type Aturan<T> = (v: unknown) => { v: T } | string;
export type Skema = Record<string, Aturan<unknown>>;
type Galat = Record<string, string>;
type Data<S> = { [K in keyof S]: S[K] extends Aturan<infer T> ? T : never };
export type Hasil<T> = { ok: true; data: T } | { ok: false; galat: Galat };

// form multipart mengirim baris baru sebagai \r\n: samakan dulu supaya hitungannya sama dengan di form
const teks = (min: number, max: number): Aturan<string> => (v) => {
  const s = typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim() : v == null ? "" : null;
  if (s === null) return "Harus berupa teks.";
  if (s.length >= min && s.length <= max) return { v: s };
  return s ? `Panjang ${min}–${max} karakter, sekarang ${s.length}.` : WAJIB;
};

// sandi tidak di-trim: spasi di awal/akhir tetap bagian dari sandi
const sandi = (min: number): Aturan<string> => (v) => {
  const s = typeof v === "string" ? v : "";
  if (!s) return WAJIB;
  return s.length >= min && s.length <= 128 ? { v: s } : `Sandi ${min}–128 karakter, sekarang ${s.length}.`;
};

/** Sandi baru (daftar, reset, ganti): SKPL-F-01. */
const sandiBaru: Aturan<string> = (v) => {
  const r = sandi(8)(v);
  if (typeof r === "string") return r;
  return /\p{L}/u.test(r.v) && /\d/.test(r.v) ? r : "Sandi harus berisi huruf dan angka.";
};

const kosong = (v: unknown) => v == null || (typeof v === "string" && !v.trim());

const bulat = (min: number, max: number): Aturan<number> => (v) => {
  if (kosong(v)) return WAJIB;
  const n = typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? { v: n } : `Isi dengan angka ${min}–${max}.`;
};

const bulatOpsional = (min: number, max: number, bawaan: number): Aturan<number> => (v) => {
  if (v === undefined || v === null || v === "") return { v: bawaan };
  return bulat(min, max)(v);
};

const pola = (re: RegExp, pesan: string, ubah = (s: string) => s): Aturan<string> => (v) => {
  if (kosong(v)) return WAJIB;
  const s = typeof v === "string" ? ubah(v.trim()) : "";
  return re.test(s) ? { v: s } : pesan;
};

const salahSatu = <T extends string>(daftar: readonly T[]): Aturan<T> => (v) =>
  daftar.includes(v as T) ? { v: v as T } : kosong(v) ? WAJIB : `Pilih salah satu: ${daftar.join(", ")}.`;

// dihitung saat dipakai supaya ikut berganti tahun
const angkatan: Aturan<number> = (v) => bulat(2000, new Date().getFullYear() + 1)(v);

// kotak centang: "on"/"true"/"1" dari form, true dari JSON
const wajibCentang = (pesan: string): Aturan<true> => (v) =>
  v === true || v === "true" || v === "1" || v === "on" ? { v: true } : pesan;

const benarSalah: Aturan<boolean> = (v) => (typeof v === "boolean" ? { v } : "Harus true atau false.");

const tahunAjaran: Aturan<string> = (v) => {
  if (kosong(v)) return WAJIB;
  const s = typeof v === "string" ? v.trim() : "";
  const m = /^(\d{4})\/(\d{4})$/.exec(s);
  if (!m) return "Format tahun ajaran harus YYYY/YYYY, misalnya 2025/2026.";
  const awal = Number(m[1]);
  const akhir = Number(m[2]);
  if (awal < 2000 || akhir !== awal + 1) {
    return "Tahun ajaran tidak valid, misalnya 2025/2026.";
  }
  // dihitung saat dipakai, sama seperti angkatan
  const maks = new Date().getFullYear() + 1;
  if (awal > maks) return `Tahun ajaran paling jauh ${maks}/${maks + 1}. Pilih tahun ajaran catatanmu dibuat.`;
  return { v: s };
};

// tag boleh "a, b" (form) atau ["a","b"] (JSON)
const tag: Aturan<string[]> = (v) => {
  const arr = Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : v == null ? [] : null;
  if (!arr || arr.some((t) => typeof t !== "string")) return "Tag harus teks.";
  const bersih = [...new Set(arr.map((t: string) => t.trim()).filter(Boolean))];
  return bersih.length <= 8 && bersih.every((t) => t.length <= 30) ? { v: bersih } : "Maksimal 8 tag, masing-masing ≤ 30 karakter.";
};

export function periksa<S extends Record<string, Aturan<unknown>>>(skema: S, input: unknown): Hasil<Data<S>>;
export function periksa<S extends Record<string, Aturan<unknown>>>(skema: S, input: unknown, parsial: true): Hasil<Partial<Data<S>>>;
export function periksa(skema: Record<string, Aturan<unknown>>, input: unknown, parsial = false) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, galat: { _: "Body harus objek JSON." } };
  }
  const obj = input as Record<string, unknown>;
  const data: Record<string, unknown> = {};
  const galat: Galat = {};
  for (const [k, aturan] of Object.entries(skema)) {
    if (parsial && obj[k] === undefined) continue;
    const r = adaNul(obj[k]) ? "Ada karakter yang tidak bisa disimpan (NUL). Hapus lalu ketik ulang." : aturan(obj[k]);
    if (typeof r === "string") galat[k] = r;
    else data[k] = r.v;
  }
  if (Object.keys(galat).length) return { ok: false, galat };
  if (parsial && !Object.keys(data).length) return { ok: false, galat: { _: "Tidak ada field yang diubah." } };
  return { ok: true, data };
}

export const SKEMA = {
  semester: { nomor: bulat(1, 14), nama: teks(3, 40) },
  matkul: {
    // kode resmi UMS bisa panjang (SIF3251301, KOM50643) atau kode Camat (TI407, TIP001)
    kode: pola(/^[A-Z]{2,4}\d{3,8}$/, "Format kode mis. SIF3251301 atau TI407.", (s) => s.toUpperCase()),
    nama: teks(3, 100),
    semester: bulat(1, 14),
    sks: bulat(0, 8),
    dosen: teks(0, 100),
    prodi: teks(2, 60),
    deskripsi: teks(10, 300),
    warna: salahSatu(WARNA),
    ikon: salahSatu(IKON),
  },
  daftar: {
    username: pola(/^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/, "3–30 huruf kecil, angka, atau tanda hubung.", (s) => s.toLowerCase()),
    nama: teks(3, 60),
    email: pola(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Tulis email seperti nama@contoh.com.", (s) => s.toLowerCase()),
    password: sandiBaru,
    prodi: teks(2, 100),
    angkatan,
    setujuSk: wajibCentang("Setujui syarat dan ketentuan dulu untuk membuat akun."),
  },
  aturPengguna: { aktif: benarSalah, peran: salahSatu(PERAN) },
  profil: { nama: teks(3, 60), prodi: teks(2, 100), angkatan },
  gantiSandi: { sandiLama: sandi(1), password: sandiBaru },
  lupaSandi: {
    email: pola(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Tulis email seperti nama@contoh.com.", (s) => s.toLowerCase()),
  },
  resetSandi: { token: teks(1, 200), password: sandiBaru },
  masuk: {
    email: pola(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Tulis email seperti nama@contoh.com.", (s) => s.toLowerCase()),
    password: sandi(1),
  },
  catatanBerkas: {
    matkul: pola(/^[a-z0-9-]{1,80}$/, "Pilih mata kuliahnya dulu."),
    judul: teks(5, 120),
    deskripsi: teks(0, 500),
    tahunAjaran,
    pertemuan: bulatOpsional(1, 16, 1),
    tag,
    pernyataanKaryaSendiri: wajibCentang("Centang pernyataan bahwa catatan ini karya sendiri dan bukan buatan AI."),
  },
  editCatatan: {
    matkul: pola(/^[a-z0-9-]{1,80}$/, "Pilih mata kuliahnya dulu."),
    judul: teks(5, 120),
    deskripsi: teks(0, 500),
    tahunAjaran,
    pertemuan: bulat(1, 16),
    isi: teks(30, 20000),
    tag,
  },
  // versi = `diperbarui` dari catatan yang sedang dilihat admin; wajib untuk setujui dan tolak (lib/moderasi.ts)
  moderasiCatatan: { aksi: salahSatu(AKSI_MODERASI), alasan: teks(0, 300), versi: teks(0, 40) },
  laporan: {
    catatan: teks(1, 200),
    kategori: salahSatu(KATEGORI_LAPORAN),
    keterangan: teks(0, 300),
  },
  moderasiLaporan: { aksi: salahSatu(AKSI_LAPORAN), alasan: teks(0, 300) },
};

/** PATCH mata kuliah: `aktif` hanya bisa diubah, tidak diisi saat menambah (SKPL-F-19). */
export const SKEMA_UBAH_MATKUL = { ...SKEMA.matkul, aktif: benarSalah };

export type DataLaporan = Data<typeof SKEMA.laporan>;
export type DataAturPengguna = Data<typeof SKEMA.aturPengguna>;
export type DataProfil = Data<typeof SKEMA.profil>;
export type DataDaftar = Data<typeof SKEMA.daftar>;

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

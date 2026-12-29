import type { FilterCatatan } from "./pencarian";

/** Alamat dan nomor halaman hasil pencarian (SKPL-F-10, F-11). Tanpa dependensi, aman untuk Client Component. */

export type IsianCari = Partial<Record<"q" | "matkul" | "semester" | "tahunAjaran" | "tipeBerkas" | "urut", string>>;

/** Hanya yang terisi yang ikut di alamat, supaya tautannya pendek dan enak dibagikan. */
export function urlCari(isian: IsianCari, halaman = 1) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(isian)) {
    if (v?.trim() && !(k === "urut" && v === "terbaru")) sp.set(k, v.trim());
  }
  if (halaman > 1) sp.set("halaman", String(halaman));
  const s = sp.toString();
  return s ? `/cari?${s}` : "/cari";
}

export const keIsian = (f: FilterCatatan): IsianCari => ({
  q: f.q ?? "",
  matkul: f.matkul ?? "",
  semester: f.semester ? String(f.semester) : "",
  tahunAjaran: f.tahunAjaran ?? "",
  tipeBerkas: f.tipeBerkas ?? "",
  urut: f.urut,
});

export const PER_HALAMAN = 20;

/** Potongan daftar yang sudah ada di tangan. Nomor halaman yang aneh atau kelewatan dibawa ke halaman yang ada. */
export function potongHalaman<T>(daftar: T[], diminta: unknown) {
  const total = Math.max(1, Math.ceil(daftar.length / PER_HALAMAN));
  const halaman = Math.min(total, Math.max(1, Number.parseInt(String(diminta), 10) || 1));
  const mulai = (halaman - 1) * PER_HALAMAN;
  return { halaman, total, mulai, data: daftar.slice(mulai, mulai + PER_HALAMAN) };
}

/** `?semester=` di /matkul: nilai selain nomor semester yang ada diabaikan. */
export const semesterDari = (nilai: unknown, ada: number[]) => ada.find((n) => String(n) === nilai) ?? null;

/** Halaman pertama, terakhir, dan sekitar yang sekarang; null berarti ada yang dilewati. */
export function nomorHalaman(sekarang: number, total: number): (number | null)[] {
  const tampil = [...new Set([1, sekarang - 1, sekarang, sekarang + 1, total])].filter((n) => n >= 1 && n <= total);
  return tampil.flatMap((n, i) => {
    const lewat = i ? n - tampil[i - 1] : 1;
    return lewat === 1 ? [n] : lewat === 2 ? [n - 1, n] : [null, n];
  });
}

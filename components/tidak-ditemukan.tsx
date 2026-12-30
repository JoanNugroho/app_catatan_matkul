import Link from "next/link";

export const JUDUL_TIDAK_DITEMUKAN = "Halaman tidak ditemukan";

/** Isi halaman 404, tanpa navbar dan footer supaya bisa dipakai di dalam layout situs. */
export function TidakDitemukan() {
  return (
    <div className="halaman-malam flex min-h-[calc(100lvh+14rem)] flex-col items-center justify-center px-5 pb-20 text-center">
      <p aria-hidden className="font-poster text-[42vw] leading-none text-lampu sm:text-[260px]">
        404
      </p>
      <h1 className="mt-6 font-serif text-3xl font-bold tracking-tight text-balance sm:text-[44px]">
        Halaman ini belum ada catatannya
      </h1>
      <p className="mt-3 max-w-md text-kertas-soft">
        Mungkin tautannya salah ketik, atau catatannya sudah dipindah.
      </p>
      <Link
        href="/matkul"
        className="mt-6 inline-flex h-11 items-center rounded-[3px] bg-lampu px-6 text-sm font-semibold text-malam transition-colors hover:bg-kertas"
      >
        Lihat semua mata kuliah
      </Link>
    </div>
  );
}

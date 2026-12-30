"use client";

import Link from "next/link";

/** Isi halaman galat (dipakai error.tsx), tanpa navbar dan footer seperti halaman 404. */
export function HalamanGalat({ retry }: { retry: () => void }) {
  return (
    <div className="halaman-malam flex min-h-[calc(100lvh+14rem)] flex-col items-center justify-center px-5 pb-20 text-center">
      <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-[44px]">Halaman ini gagal dimuat</h1>
      <p className="mt-3 max-w-md text-kertas-soft">
        Ada gangguan saat menyiapkan halaman. Coba lagi, atau kembali ke beranda kalau alamatnya keliru.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 cursor-pointer items-center rounded-[3px] bg-lampu px-6 text-sm font-semibold text-malam transition-colors hover:bg-kertas"
        >
          Coba lagi
        </button>
        <Link href="/" className="inline-flex h-11 items-center rounded-[3px] border border-kertas/40 px-6 text-sm font-semibold">
          Ke beranda
        </Link>
      </div>
    </div>
  );
}

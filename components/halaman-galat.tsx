"use client";

import Link from "next/link";

/** Isi halaman galat (dipakai error.tsx), tanpa navbar dan footer seperti halaman 404. */
export function HalamanGalat({ retry }: { retry: () => void }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center bg-canvas px-5 text-center">
      <h1 className="text-3xl font-extrabold tracking-tight">Halaman ini gagal dimuat</h1>
      <p className="mt-2 max-w-md text-ink-soft">
        Ada gangguan saat menyiapkan halaman. Coba lagi, atau kembali ke beranda kalau alamatnya keliru.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 cursor-pointer items-center rounded-full bg-ink px-6 text-sm font-semibold text-white"
        >
          Coba lagi
        </button>
        <Link href="/" className="inline-flex h-11 items-center rounded-full border border-line px-6 text-sm font-semibold">
          Ke beranda
        </Link>
      </div>
    </div>
  );
}

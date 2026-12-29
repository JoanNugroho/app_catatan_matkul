"use client";

import { useRef } from "react";
import { Paginasi } from "./paginasi";

/**
 * Daftar yang nomor halamannya disimpan di komponen. Setelah pindah halaman, fokus dan layar kembali ke awal
 * daftar: tombol yang baru ditekan bisa hilang, dan fokusnya tidak boleh jatuh ke body.
 */
export function DaftarBerhalaman({
  halaman,
  total,
  onPilih,
  className = "scroll-mt-24",
  children,
}: {
  halaman: number;
  total: number;
  onPilih: (n: number) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const daftar = useRef<HTMLDivElement>(null);
  return (
    <div ref={daftar} tabIndex={-1} className={`outline-none! ${className}`}>
      {children}
      <Paginasi
        halaman={halaman}
        total={total}
        onPilih={(n) => {
          onPilih(n);
          daftar.current?.focus({ preventScroll: true });
          daftar.current?.scrollIntoView();
        }}
      />
    </div>
  );
}

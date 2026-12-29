"use client";

import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";

/**
 * Beranda punya footer sendiri. Di halaman beralamat dinamis alamatnya baru diketahui saat ada permintaan;
 * halaman seperti itu tidak pernah beranda, jadi kerangkanya langsung memakai footer yang biasa.
 */
export function PilihFooter({ beranda, lain }: { beranda: ReactNode; lain: ReactNode }) {
  return (
    <Suspense fallback={lain}>
      <Isi beranda={beranda} lain={lain} />
    </Suspense>
  );
}

function Isi({ beranda, lain }: { beranda: ReactNode; lain: ReactNode }) {
  return usePathname() === "/" ? beranda : lain;
}

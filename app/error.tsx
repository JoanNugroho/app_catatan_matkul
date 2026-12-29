"use client";

import { HalamanGalat } from "@/components/halaman-galat";

/** Galat di luar halaman situs, mis. panel admin atau layout situs itu sendiri. */
export default function Galat({ retry }: { retry: () => void }) {
  return (
    <main className="flex-1">
      <HalamanGalat retry={retry} />
    </main>
  );
}

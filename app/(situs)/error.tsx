"use client";

import { HalamanGalat } from "@/components/halaman-galat";

/** Galat di halaman situs; navbar dan footer dari layout tetap tampil. */
export default function Galat({ retry }: { retry: () => void }) {
  return <HalamanGalat retry={retry} />;
}

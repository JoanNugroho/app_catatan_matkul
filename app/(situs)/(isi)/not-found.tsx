import type { Metadata } from "next";
import { JUDUL_TIDAK_DITEMUKAN } from "@/components/tidak-ditemukan";

export const metadata: Metadata = { title: JUDUL_TIDAK_DITEMUKAN };

/** Untuk notFound() dari halaman situs: navbar dan footer sudah dari layout. */
export { TidakDitemukan as default } from "@/components/tidak-ditemukan";

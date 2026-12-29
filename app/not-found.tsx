import type { Metadata } from "next";
import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { JUDUL_TIDAK_DITEMUKAN, TidakDitemukan } from "@/components/tidak-ditemukan";

export const metadata: Metadata = { title: JUDUL_TIDAK_DITEMUKAN };

/** Untuk alamat yang tidak cocok dengan halaman mana pun, jadi kerangka situsnya dipasang di sini. */
export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="flex-1 bg-canvas">
        <TidakDitemukan />
      </main>
      <Footer />
    </>
  );
}

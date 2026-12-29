import { Footer } from "@/components/footer";
import { Navbar } from "@/components/navbar";
import { TidakDitemukan } from "@/components/tidak-ditemukan";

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

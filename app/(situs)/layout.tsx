import { Suspense } from "react";
import { Navbar } from "@/components/navbar";
import { TransisiHalaman } from "@/components/transisi-halaman";

/**
 * Kerangka situs publik. Isi dan footernya diatur (isi)/layout.tsx; halaman masuk dan daftar di (gerbang) tanpa footer.
 * Dashboard admin punya kerangka sendiri di app/admin.
 */
export default function SitusLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Navbar />
      {children}
      {/* membaca alamat halaman, yang di /matkul/[slug] dan sejenisnya baru ada saat permintaan */}
      <Suspense>
        <TransisiHalaman />
      </Suspense>
    </>
  );
}

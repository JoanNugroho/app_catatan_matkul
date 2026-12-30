import { Footer } from "@/components/footer";

/** Isi halaman minimal setinggi layar, jadi footer baru terlihat setelah digulir. */
export default function IsiLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="min-h-lvh flex-1 bg-kertas">{children}</main>
      <Footer />
    </>
  );
}

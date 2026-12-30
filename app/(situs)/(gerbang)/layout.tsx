import { PanggungMasuk } from "@/components/panggung-masuk";

/** Masuk dan daftar berbagi satu kartu, supaya panelnya bisa menyeberang saat berpindah halaman. Tanpa footer. */
export default function GerbangLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex-1 bg-malam">
      <PanggungMasuk />
      {children}
    </main>
  );
}

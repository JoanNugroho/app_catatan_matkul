import { PanggungMasuk } from "@/components/panggung-masuk";

/** Masuk dan daftar berbagi satu kartu, supaya panelnya bisa menyeberang saat berpindah halaman. */
export default function GerbangLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <PanggungMasuk />
      {children}
    </>
  );
}

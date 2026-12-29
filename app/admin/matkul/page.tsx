import type { Metadata } from "next";
import { HalamanAdmin, KelolaMatkul } from "@/components/panel-admin";

export const metadata: Metadata = { title: "Mata kuliah" };

export const instant = false; // lihat Penjaga di app/admin/layout.tsx

export default function AdminKelolaMatkulPage() {
  return (
    <HalamanAdmin judul="Mata kuliah" sub="Tambah, ubah, dan hapus mata kuliah.">
      <KelolaMatkul />
    </HalamanAdmin>
  );
}

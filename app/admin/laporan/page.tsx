import type { Metadata } from "next";
import { HalamanAdmin, ModerasiLaporan } from "@/components/panel-admin";

export const metadata: Metadata = { title: "Laporan" };

export const instant = false; // lihat Penjaga di app/admin/layout.tsx

export default function AdminModerasiLaporanPage() {
  return (
    <HalamanAdmin judul="Laporan" sub="Laporan dari pengguna tentang catatan yang bermasalah.">
      <ModerasiLaporan />
    </HalamanAdmin>
  );
}

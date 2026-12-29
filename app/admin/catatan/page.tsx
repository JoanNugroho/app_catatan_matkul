import type { Metadata } from "next";
import { HalamanAdmin, ModerasiCatatan } from "@/components/panel-admin";

export const metadata: Metadata = { title: "Moderasi catatan" };

export const instant = false; // lihat Penjaga di app/admin/layout.tsx

export default function AdminModerasiCatatanPage() {
  return (
    <HalamanAdmin judul="Moderasi catatan" sub="Tinjau catatan baru sebelum diberi tanda terverifikasi.">
      <ModerasiCatatan />
    </HalamanAdmin>
  );
}

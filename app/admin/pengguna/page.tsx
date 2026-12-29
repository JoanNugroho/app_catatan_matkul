import type { Metadata } from "next";
import { KelolaPengguna } from "@/components/kelola-pengguna";
import { HalamanAdmin } from "@/components/panel-admin";

export const metadata: Metadata = { title: "Pengguna" };

export const instant = false; // lihat Penjaga di app/admin/layout.tsx

export default function AdminPenggunaPage() {
  return (
    <HalamanAdmin judul="Pengguna" sub="Cari akun, nonaktifkan yang melanggar, dan atur siapa yang menjadi admin.">
      <KelolaPengguna />
    </HalamanAdmin>
  );
}

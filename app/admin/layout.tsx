import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { MemuatShell, ShellAdmin } from "@/components/panel-admin";
import { penggunaSaatIni } from "@/lib/auth";
import { urlMasuk } from "@/lib/lanjut";

export const metadata: Metadata = {
  title: { default: "Dashboard Admin", template: "%s · Admin Camat" },
  robots: { index: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  // peran (cookie) dan menu aktif (path rute [id]) baru diketahui saat halamannya diminta
  return (
    <Suspense fallback={<MemuatShell />}>
      <Penjaga>{children}</Penjaga>
    </Suspense>
  );
}

/**
 * Peran dicek di server (NF-12): selain admin, panelnya tidak dirender sama sekali. Karena itu tiap halaman
 * di bawahnya memakai `instant = false`: `next dev` tidak bisa memvalidasi navigasi ke halaman yang tidak dirender.
 */
async function Penjaga({ children }: { children: React.ReactNode }) {
  await connection();
  const u = await penggunaSaatIni();
  if (u?.peran === "admin") return <ShellAdmin nama={u.nama}>{children}</ShellAdmin>;
  return (
    <main className="grid min-h-screen place-items-center bg-malam p-5">
      <EmptyState
        tingkat="h1"
        judul="Khusus admin"
        teks="Masuk dengan akun yang berperan admin untuk membuka dashboard."
        aksi={
          <Link href={urlMasuk("/admin")} className="rounded-[3px] bg-ink px-5 py-2.5 text-sm font-semibold text-white">
            Masuk
          </Link>
        }
      />
    </main>
  );
}

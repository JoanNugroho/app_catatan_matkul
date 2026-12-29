import type { Metadata } from "next";
import { Suspense } from "react";
import { MemuatShell, ShellAdmin } from "@/components/panel-admin";

export const metadata: Metadata = {
  title: { default: "Dashboard Admin", template: "%s · Admin Camat" },
  robots: { index: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  // menu aktif dibaca dari path, yang pada rute [id] baru diketahui saat halamannya diminta
  return (
    <Suspense fallback={<MemuatShell />}>
      <ShellAdmin>{children}</ShellAdmin>
    </Suspense>
  );
}

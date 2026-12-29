import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { PengaturanAkun } from "@/components/pengaturan-akun";
import { penggunaSaatIni } from "@/lib/auth";
import { getPengguna } from "@/lib/kueri";
import { profilSaya } from "@/lib/profil";

export const metadata: Metadata = { title: "Pengaturan Akun", robots: { index: false } };

export default function AkunPage() {
  return (
    <HalamanKertas judul="Pengaturan akun" sub="Ubah data diri, foto profil, dan sandimu.">
          <Suspense fallback={<Kerangka className="h-[640px] bg-lembar" />}>
            <Isi />
          </Suspense>
    </HalamanKertas>
  );
}

async function Isi() {
  await connection();
  const u = await penggunaSaatIni();
  if (!u) return <MasukDulu lanjut="/akun" teks="Masuk untuk mengubah akunmu." />;
  const [profil, publik] = await Promise.all([profilSaya(u.id), getPengguna(u.username)]);
  return <PengaturanAkun key={u.id} awal={profil} warna={publik!.warna} />;
}

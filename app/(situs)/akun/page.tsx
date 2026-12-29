import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { PengaturanAkun } from "@/components/pengaturan-akun";
import { penggunaSaatIni } from "@/lib/auth";
import { getPengguna } from "@/lib/kueri";
import { profilSaya } from "@/lib/profil";

export const metadata: Metadata = { title: "Pengaturan Akun", robots: { index: false } };

export default function AkunPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-2xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Pengaturan akun</h1>
        <p className="mt-2 text-ink-soft">Ubah data diri, foto profil, dan sandimu.</p>
        <div className="mt-8">
          <Suspense fallback={<Kerangka className="h-[640px] bg-white" />}>
            <Isi />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function Isi() {
  await connection();
  const u = await penggunaSaatIni();
  if (!u) return <MasukDulu lanjut="/akun" teks="Masuk untuk mengubah akunmu." />;
  const [profil, publik] = await Promise.all([profilSaya(u.id), getPengguna(u.username)]);
  return <PengaturanAkun key={u.id} awal={profil} warna={publik!.warna} />;
}

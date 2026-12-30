import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DaftarNotifikasi } from "@/components/daftar-notifikasi";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { penggunaSaatIni } from "@/lib/auth";

export const metadata: Metadata = { title: "Notifikasi", robots: { index: false } };

export default function NotifikasiPage() {
  return (
    <HalamanKertas judul="Notifikasi" sub="Kabar tentang catatan, laporan, dan badge milikmu." tumpuk={false}>
          <Suspense fallback={<Kerangka className="h-[360px] bg-lembar" />}>
            <Isi />
          </Suspense>
    </HalamanKertas>
  );
}

async function Isi() {
  await connection();
  const u = await penggunaSaatIni();
  return u ? <DaftarNotifikasi key={u.id} username={u.username} /> : <MasukDulu lanjut="/notifikasi" teks="Masuk untuk melihat notifikasimu." />;
}

import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { DaftarNotifikasi } from "@/components/daftar-notifikasi";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { penggunaSaatIni } from "@/lib/auth";

export const metadata: Metadata = { title: "Notifikasi", robots: { index: false } };

export default function NotifikasiPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-2xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Notifikasi</h1>
        <p className="mt-2 text-ink-soft">Kabar tentang catatan, laporan, dan badge milikmu.</p>
        <div className="mt-8">
          <Suspense fallback={<Kerangka className="h-[360px] bg-white" />}>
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
  return u ? <DaftarNotifikasi key={u.id} username={u.username} /> : <MasukDulu lanjut="/notifikasi" teks="Masuk untuk melihat notifikasimu." />;
}

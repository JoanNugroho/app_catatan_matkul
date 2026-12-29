import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NotePencil } from "@phosphor-icons/react/dist/ssr";
import { CatatanSaya } from "@/components/catatan-saya";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { penggunaSaatIni } from "@/lib/auth";

export const metadata: Metadata = { title: "Catatan Saya", robots: { index: false } };

export default function CatatanSayaPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-4xl px-5 pt-12 pb-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Catatan saya</h1>
            <p className="mt-2 text-ink-soft">Pantau statusnya, perbaiki, atau hapus catatan yang kamu unggah.</p>
          </div>
          <Link
            href="/kirim"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-black"
          >
            <NotePencil weight="bold" aria-hidden /> Unggah Catatan
          </Link>
        </div>
        <div className="mt-8">
          <Suspense fallback={<Kerangka className="h-[420px] bg-white" />}>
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
  return u ? <CatatanSaya key={u.id} /> : <MasukDulu lanjut="/catatan-saya" teks="Masuk untuk melihat catatan yang kamu unggah." />;
}

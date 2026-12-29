import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { NotePencil } from "@phosphor-icons/react/dist/ssr";
import { CatatanSaya } from "@/components/catatan-saya";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { MasukDulu } from "@/components/masuk-dulu";
import { penggunaSaatIni } from "@/lib/auth";

export const metadata: Metadata = { title: "Catatan Saya", robots: { index: false } };

export default function CatatanSayaPage() {
  return (
    <HalamanKertas
      judul="Catatan saya"
      sub="Pantau statusnya, perbaiki, atau hapus catatan yang kamu unggah."
      lebar="max-w-4xl"
      tumpuk={false}
      aksi={
        <Link
          href="/kirim"
          className="inline-flex h-12 items-center gap-2 rounded-[3px] bg-lampu px-5 text-sm font-semibold text-malam transition-colors hover:bg-kertas"
        >
          <NotePencil weight="bold" aria-hidden /> Unggah Catatan
        </Link>
      }
    >
      <Suspense fallback={<Kerangka className="h-[420px] bg-lembar" />}>
        <Isi />
      </Suspense>
    </HalamanKertas>
  );
}

async function Isi() {
  await connection();
  const u = await penggunaSaatIni();
  return u ? <CatatanSaya key={u.id} /> : <MasukDulu lanjut="/catatan-saya" teks="Masuk untuk melihat catatan yang kamu unggah." />;
}

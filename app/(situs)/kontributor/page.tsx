import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { Ring } from "@/components/ui";
import { formatAngka, labelProdi } from "@/lib/format";
import { kontributorTeratas } from "@/lib/kueri";

export const metadata: Metadata = {
  title: "Kontributor",
  description: "Mahasiswa yang membagikan catatan kuliahnya.",
};

const GRID = "grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3";

export default function KontributorPage() {
  return (
    <HalamanKertas
      judul="Kontributor"
      lebar="max-w-6xl"
      sub={
        <>
          Diurutkan dari tanda “bermanfaat” terbanyak. Buka profil untuk melihat semua catatan mereka, atau lihat{" "}
          <Link href="/leaderboard" className="font-semibold text-kertas underline underline-offset-4">
            leaderboard bulan ini
          </Link>
          .
        </>
      }
    >
      <Suspense
        fallback={
          <div className={GRID}>
            <Kerangka jumlah={6} className="h-[260px] bg-lembar" />
          </div>
        }
      >
        <DaftarKontributor />
      </Suspense>
    </HalamanKertas>
  );
}

async function DaftarKontributor() {
  await connection();
  const daftar = await kontributorTeratas();
  if (!daftar.length) {
    return (
      <EmptyState
        judul="Belum ada kontributor"
        teks="Kirim catatanmu, dan namamu jadi yang pertama di sini."
      />
    );
  }
  return (
    <ul className={GRID}>
      {daftar.map((k, i) => (
        <li key={k.username}>
          <Link
            href={`/profil/${k.username}`}
            className="group relative flex h-full flex-col overflow-hidden rounded-2xl bg-lembar p-6 shadow-kertas transition-transform hover:-translate-y-1"
          >
            <div className="flex items-start gap-4">
              <Avatar nama={k.nama} warna={k.warna} foto={k.foto} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-xl font-bold">{k.nama}</p>
                <p className="text-sm text-muted">{labelProdi(k)}</p>
              </div>
              <span className="font-poster text-[32px] leading-none text-lampu-tua">{i + 1}</span>
            </div>
            <p className="mt-4 line-clamp-2 text-sm text-ink-soft [overflow-wrap:anywhere]">{k.bio}</p>
            <p className="mt-3 line-clamp-2 text-xs text-muted">{k.namaMatkul.join(" · ")}</p>
            <div className="relative z-10 mt-auto flex items-end justify-between pt-6">
              <div className="text-sm">
                <span className="font-bold">{k.stat.jumlah}</span>{" "}
                <span className="text-muted">catatan ·</span>{" "}
                <span className="font-bold">{formatAngka(k.stat.disukai)}</span>{" "}
                <span className="text-muted">bermanfaat</span>
              </div>
              <Ring
                value={k.stat.persenVerif}
                warna={k.warna}
                label={`${k.stat.persenVerif}% terverifikasi`}
              />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

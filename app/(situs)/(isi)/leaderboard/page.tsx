import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { Kerangka } from "@/components/kerangka";
import { Podium } from "@/components/podium";
import { db } from "@/lib/db";
import { formatAngka, labelProdi } from "@/lib/format";
import { ambilLeaderboard, geserBulan, namaBulan, rentangBulan } from "@/lib/leaderboard";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Sepuluh kontributor teratas di Camat setiap bulan.",
};

export default function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  return (
    <div className="halaman-malam">
      <div className="mx-auto max-w-5xl px-5 pt-10 pb-24 sm:pt-14 sm:pb-32">
        <h1 className="text-[40px] leading-[1.05] font-bold tracking-tight sm:text-[72px]">Leaderboard</h1>
        <p className="mt-3 text-kertas-soft/85 sm:text-lg">
          Sepuluh kontributor teratas tiap bulan.{" "}
          <Link href="/kontributor" className="font-semibold text-kertas underline underline-offset-4">
            Lihat semua kontributor
          </Link>
        </p>
        <Suspense fallback={<Kerangka jumlah={6} className="mt-3 h-[92px] bg-kertas/5" />}>
          <Peringkat searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

const tombolBulan = "grid size-11 place-items-center rounded-[3px] border";

/** 10 besar per bulan dari catatan Disetujui (SKPL-F-23, AB-13). */
async function Peringkat({ searchParams }: Pick<PageProps<"/leaderboard">, "searchParams">) {
  await connection();
  const { bulan: diminta } = await searchParams;
  const kini = rentangBulan()!.bulan;
  const bulan = rentangBulan(typeof diminta === "string" ? diminta : null)?.bulan;
  if (!bulan || bulan > kini) redirect("/leaderboard");

  const hasil = await ambilLeaderboard(await db(), { bulan });
  if (!hasil.ok) redirect("/leaderboard");
  const { peringkat, bobot } = hasil.data;

  return (
    <>
      <nav aria-label="Pilih bulan" className="mt-10 flex items-center justify-between gap-3">
        <Link
          href={`/leaderboard?bulan=${geserBulan(bulan, -1)}`}
          aria-label={`Bulan sebelumnya, ${namaBulan(geserBulan(bulan, -1))}`}
          className={`${tombolBulan} border-kertas/30 transition-colors hover:border-lampu hover:text-lampu`}
        >
          <CaretLeft aria-hidden />
        </Link>
        <h2 className="text-2xl font-bold sm:text-[32px]">{namaBulan(bulan)}</h2>
        {bulan < kini ? (
          <Link
            href={`/leaderboard?bulan=${geserBulan(bulan, 1)}`}
            aria-label={`Bulan berikutnya, ${namaBulan(geserBulan(bulan, 1))}`}
            className={`${tombolBulan} border-kertas/30 transition-colors hover:border-lampu hover:text-lampu`}
          >
            <CaretRight aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={`${tombolBulan} border-kertas/10 text-kertas/25`}>
            <CaretRight />
          </span>
        )}
      </nav>
      {peringkat.length ? (
        <>
          <div className="mt-10 sm:mt-14">
            <Podium
              key={bulan}
              juara={peringkat.slice(0, 3).map((k) => ({
                ...k,
                nilai: formatAngka(k.skor),
                satuan: "poin",
                rincian: `${k.jumlahCatatan}\u00a0catatan · ${formatAngka(k.jumlahRating)}\u00a0bermanfaat · ${formatAngka(k.jumlahUnduhan)}\u00a0unduhan${k.badge.length ? ` · ${k.badge.length}\u00a0badge` : ""}`,
              }))}
            />
          </div>
          {peringkat.length > 3 && (
            <ol start={4} className="border-b border-kertas/15">
              {peringkat.slice(3).map((k) => (
                <li key={k.username} className="border-t border-kertas/15">
                  <Link href={`/profil/${k.username}`} className="baris-peringkat">
                    <span className="w-[1.15em] shrink-0 font-poster text-[40px] leading-none text-lampu sm:text-[64px]">
                      <span className="sr-only">Peringkat </span>
                      {k.posisi}
                    </span>
                    <Avatar warna={k.warna} foto={k.foto} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif text-lg font-bold sm:text-[28px]">{k.nama}</span>
                      <span className="mt-0.5 block truncate text-sm text-kertas-soft/85">
                        {labelProdi({ prodi: k.prodi, angkatan: k.angkatan ?? 0 })}
                      </span>
                      <span className="mt-0.5 block text-sm text-kertas-soft/85">
                        {k.jumlahCatatan} catatan · {formatAngka(k.jumlahRating)} bermanfaat ·{" "}
                        {formatAngka(k.jumlahUnduhan)} unduhan
                        {k.badge.length > 0 && ` · ${k.badge.length} badge`}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-poster text-[28px] leading-none tabular-nums sm:text-[44px]">{formatAngka(k.skor)}</span>
                      <span className="mt-1 block text-sm text-kertas-soft/85">poin</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-6 text-sm text-kertas-soft/85">
            Poin: {bobot.catatan} per catatan disetujui, {bobot.rating} per tanda bermanfaat, {bobot.unduhan} per
            unduhan. Hanya catatan yang disetujui yang dihitung.
          </p>
        </>
      ) : (
        <EmptyState
          className="mt-5"
          judul="Belum ada peringkat di bulan ini"
          teks={bulan === kini ? "Unggah catatanmu. Begitu disetujui, namamu masuk di sini." : "Coba buka bulan lain."}
          aksi={
            bulan === kini && (
              <Link href="/kirim" className="rounded-[3px] bg-ink px-5 py-2.5 text-sm font-semibold text-white">
                Unggah Catatan
              </Link>
            )
          }
        />
      )}
    </>
  );
}

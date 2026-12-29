import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { Kerangka } from "@/components/kerangka";
import { db } from "@/lib/db";
import { formatAngka, labelProdi } from "@/lib/format";
import { ambilLeaderboard, geserBulan, namaBulan, rentangBulan } from "@/lib/leaderboard";

export const metadata: Metadata = {
  title: "Leaderboard",
  description: "Sepuluh kontributor teratas di Camat setiap bulan.",
};

export default function LeaderboardPage({ searchParams }: PageProps<"/leaderboard">) {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-3xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Leaderboard</h1>
        <p className="mt-2 text-ink-soft">
          Sepuluh kontributor teratas tiap bulan.{" "}
          <Link href="/kontributor" className="font-semibold text-ink underline underline-offset-2">
            Lihat semua kontributor
          </Link>
        </p>
        <Suspense
          fallback={
            <div className="mt-8 space-y-2.5">
              <Kerangka jumlah={6} className="h-[76px] bg-white" />
            </div>
          }
        >
          <Peringkat searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

const MEDALI = ["bg-[#f6b928]", "bg-[#d5d8de]", "bg-[#e0a273]"];
const tombolBulan = "grid size-10 place-items-center rounded-full border border-line bg-white";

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
      <nav aria-label="Pilih bulan" className="mt-8 flex items-center justify-between gap-3">
        <Link
          href={`/leaderboard?bulan=${geserBulan(bulan, -1)}`}
          aria-label={`Bulan sebelumnya, ${namaBulan(geserBulan(bulan, -1))}`}
          className={`${tombolBulan} hover:border-ink`}
        >
          <CaretLeft aria-hidden />
        </Link>
        <h2 className="text-lg font-bold">{namaBulan(bulan)}</h2>
        {bulan < kini ? (
          <Link
            href={`/leaderboard?bulan=${geserBulan(bulan, 1)}`}
            aria-label={`Bulan berikutnya, ${namaBulan(geserBulan(bulan, 1))}`}
            className={`${tombolBulan} hover:border-ink`}
          >
            <CaretRight aria-hidden />
          </Link>
        ) : (
          <span aria-hidden className={`${tombolBulan} text-line`}>
            <CaretRight />
          </span>
        )}
      </nav>
      {peringkat.length ? (
        <>
          <ol className="mt-5 space-y-2.5">
            {peringkat.map((k) => (
              <li key={k.username}>
                <Link
                  href={`/profil/${k.username}`}
                  className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,.05)] transition-transform hover:-translate-y-0.5 sm:gap-4 sm:px-5"
                >
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${MEDALI[k.posisi - 1] ?? "text-ink-soft"}`}
                  >
                    <span className="sr-only">Peringkat </span>
                    {k.posisi}
                  </span>
                  <Avatar nama={k.nama} warna={k.warna} foto={k.foto} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{k.nama}</span>
                    <span className="block truncate text-xs text-ink-soft">
                      {labelProdi({ prodi: k.prodi, angkatan: k.angkatan ?? 0 })}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {k.jumlahCatatan} catatan · {formatAngka(k.jumlahRating)} bermanfaat ·{" "}
                      {formatAngka(k.jumlahUnduhan)} unduhan
                      {k.badge.length > 0 && ` · ${k.badge.length} badge`}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-lg leading-tight font-extrabold tabular-nums">
                      {formatAngka(k.skor)}
                    </span>
                    <span className="block text-xs text-ink-soft">poin</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-5 text-xs text-ink-soft">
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
              <Link href="/kirim" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white">
                Unggah Catatan
              </Link>
            )
          }
        />
      )}
    </>
  );
}

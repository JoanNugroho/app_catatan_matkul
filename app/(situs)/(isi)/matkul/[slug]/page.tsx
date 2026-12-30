import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  CaretLeft,
  ChalkboardTeacher,
  NotePencil,
} from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar";
import { DaftarCatatan } from "@/components/daftar-catatan";
import { PosterMatkul } from "@/components/poster";
import { JUDUL_TIDAK_DITEMUKAN } from "@/components/tidak-ditemukan";
import { labelProdi, labelSks } from "@/lib/format";
import { catatanByMatkul, getMatkul, kontributorMatkul } from "@/lib/kueri";
import { palet } from "@/lib/warna";

/** Dipakai metadata dan halamannya, tetapi hanya sekali ke database per permintaan. */
const muatMatkul = cache(async (slug: string) => {
  await connection();
  return getMatkul(slug);
});

export async function generateMetadata({
  params,
}: PageProps<"/matkul/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const m = await muatMatkul(slug);
  return m ? { title: m.nama, description: m.deskripsi } : { title: JUDUL_TIDAK_DITEMUKAN };
}

export default async function MatkulDetailPage({
  params,
}: PageProps<"/matkul/[slug]">) {
  const { slug } = await params;
  const m = await muatMatkul(slug);
  if (!m) notFound();

  const [daftar, kontributor] = await Promise.all([catatanByMatkul(slug), kontributorMatkul(slug)]);
  const p = palet(m.warna);
  const pertemuanTerisi = new Set(daftar.map((c) => c.pertemuan)).size;

  return (
    <div className="halaman-malam">
      <div className="mx-auto max-w-[1320px] px-5 pt-10 pb-14 sm:px-8 sm:pt-14 sm:pb-20">
        <Link
          href="/matkul"
          className="inline-flex items-center gap-1 text-sm font-medium text-kertas-soft underline-offset-4 hover:text-kertas hover:underline"
        >
          <CaretLeft aria-hidden /> Semua mata kuliah
        </Link>
        <header className="mt-6 grid gap-10 md:grid-cols-[minmax(0,1fr)_240px] md:gap-16 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col">
            <p className="text-sm font-semibold text-lampu">
              {[m.kode, `Semester ${m.semester}`, labelSks(m)].filter(Boolean).join(" · ")}
            </p>
            <h1 className="mt-3 text-[40px] leading-[1.02] font-bold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-[64px] lg:text-[84px]">
              {m.nama}
            </h1>
            <p className="mt-5 max-w-[56ch] text-lg text-kertas-soft">{m.deskripsi}</p>
            {m.dosen && (
              <p className="mt-3 flex items-center gap-2 text-kertas-soft/85">
                <ChalkboardTeacher size={20} aria-hidden /> {m.dosen}
              </p>
            )}
            <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-6 md:mt-auto md:pt-10">
              {[
                { n: daftar.length, l: "catatan" },
                { n: pertemuanTerisi, l: "pertemuan tercatat" },
                { n: kontributor.length, l: "kontributor" },
              ].map((x) => (
                <div key={x.l} className="flex flex-col-reverse">
                  <dt className="mt-2 text-sm text-kertas-soft/85">{x.l}</dt>
                  <dd className="font-poster text-[52px] leading-none sm:text-[72px]">{x.n}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div aria-hidden className="relative mx-auto hidden aspect-[2/3] w-full rotate-3 md:block">
            <PosterMatkul m={m} varian={0} />
          </div>
        </header>
      </div>

      <div className="min-h-[45vh] bg-kertas text-ink">
        <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-12 px-5 pt-14 pb-24 sm:px-8 sm:pt-20 sm:pb-32 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section aria-labelledby="judul-daftar">
            <h2 id="judul-daftar" className="mb-6 text-[32px] leading-tight font-bold tracking-tight sm:text-[44px]">
              Rak catatan
            </h2>
            <DaftarCatatan daftar={daftar} />
          </section>

          <aside className="space-y-6 lg:pt-[76px]">
            <div className="rounded-2xl bg-lembar p-5 shadow-kertas">
              <h2 className="text-xl font-bold">Kontributor di sini</h2>
              {kontributor.length ? (
                <ul className="mt-4 space-y-3">
                  {kontributor.map((u) => {
                    const n = daftar.filter((c) => c.penulis === u.username).length;
                    return (
                      <li key={u.username}>
                        <Link
                          href={`/profil/${u.username}`}
                          className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-canvas"
                        >
                          <Avatar nama={u.nama} warna={u.warna} foto={u.foto} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {u.nama}
                            </span>
                            <span className="block text-xs text-muted">{labelProdi(u)}</span>
                          </span>
                          <span className="text-xs font-semibold text-ink-soft">
                            {n} catatan
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-soft">Belum ada.</p>
              )}
            </div>

            {/* matkul nonaktif tidak menerima catatan baru */}
            {m.aktif && (
              <div
                className="relative overflow-hidden rounded-2xl p-5"
                style={{ background: p.pekat, color: "#f6ecd9" }}
              >
                <h2 className="text-xl font-bold">
                  Punya catatan {m.nama}?
                </h2>
                <p className="mt-1.5 text-sm">
                  Isi pertemuan yang belum ada catatannya.
                </p>
                <Link
                  href={`/kirim?matkul=${m.slug}`}
                  className="mt-5 inline-flex h-11 items-center gap-2 rounded-[3px] bg-lampu px-4 text-sm font-semibold text-malam transition-colors hover:bg-kertas"
                >
                  <NotePencil weight="bold" aria-hidden /> Kirim catatan
                </Link>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

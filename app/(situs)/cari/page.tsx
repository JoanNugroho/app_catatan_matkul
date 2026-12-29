import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { KartuCatatan } from "@/components/kartu-catatan";
import { Kerangka } from "@/components/kerangka";
import { Paginasi } from "@/components/paginasi";
import { PanelCari } from "@/components/panel-cari";
import { keIsian, urlCari } from "@/lib/cari";
import { db } from "@/lib/db";
import { semuaMatkul, tanggalJakarta } from "@/lib/kueri";
import { cariCatatan, parseFilterCatatan } from "@/lib/pencarian";
import { daftarTahunAjaran } from "@/lib/unggah";

export const metadata: Metadata = {
  title: "Cari Catatan",
  description: "Cari catatan kuliah dari judul, deskripsi, tag, atau nama mata kuliahnya.",
};

export default function CariPage({ searchParams }: PageProps<"/cari">) {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-4xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Cari catatan</h1>
        <div className="mt-6">
          <Suspense
            fallback={
              <>
                <Kerangka className="h-[190px] bg-white" />
                <div className="mt-10 space-y-3">
                  <Kerangka jumlah={4} className="h-[150px] bg-white" />
                </div>
              </>
            }
          >
            <Hasil searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

/** Pencarian, filter, urutan, dan paginasi ada di alamatnya, jadi hasilnya bisa dibagikan (SKPL-F-10, F-11). */
async function Hasil({ searchParams }: Pick<PageProps<"/cari">, "searchParams">) {
  await connection();
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(await searchParams)) {
    const nilai = Array.isArray(v) ? v[0] : v;
    // 20 per halaman (SKPL-F-11); halaman ini juga tidak menyediakan saringan penulis
    if (nilai && k !== "batas" && k !== "penulis") sp.set(k, nilai);
  }
  const filter = parseFilterCatatan(sp, false); // false: admin pun hanya melihat yang sudah disetujui di sini
  const [hasil, matkul] = await Promise.all([cariCatatan(await db(), filter), semuaMatkul()]);
  const isian = keIsian(filter);
  if (hasil.total && !hasil.data.length) redirect(urlCari(isian, hasil.totalHalaman));

  const disaring = Boolean(filter.matkul || filter.semester || filter.tahunAjaran || filter.tipeBerkas);
  return (
    <>
      <PanelCari
        awal={isian}
        matkul={matkul
          .filter((m) => m.jumlahCatatan > 0 || m.slug === filter.matkul)
          .map(({ slug, nama, kode, semester }) => ({ slug, nama, kode, semester }))}
        semester={[...new Set(matkul.map((m) => m.semester))].sort((a, b) => a - b)}
        tahunAjaran={[...new Set([...daftarTahunAjaran(new Date()), filter.tahunAjaran ?? ""])].filter(Boolean)}
      />
      <h2 aria-live="polite" className="mt-10 text-sm font-semibold text-ink-soft [overflow-wrap:anywhere]">
        {filter.q
          ? hasil.total
            ? `${hasil.total} catatan cocok dengan “${filter.q}”`
            : `Belum ada catatan yang cocok dengan “${filter.q}”`
          : `${hasil.total} catatan`}
      </h2>
      {hasil.total ? (
        <>
          <div className="mt-3 space-y-3">
            {hasil.data.map(({ dibuat, matkul: matkulDetail, penulis: penulisDetail, ...c }) => (
              <KartuCatatan
                key={c.id}
                catatan={{ ...c, matkulDetail, penulisDetail, tanggal: tanggalJakarta(dibuat) }}
                tampilkanMatkul
              />
            ))}
          </div>
          <Paginasi halaman={hasil.halaman} total={hasil.totalHalaman} href={(n) => urlCari(isian, n)} />
        </>
      ) : (
        <EmptyState
          className="mt-3"
          judul={disaring ? "Tidak ada yang cocok dengan saringan ini" : "Belum ada yang cocok"}
          teks={
            disaring
              ? "Longgarkan saringannya, atau buka salah satu mata kuliah ini."
              : "Coba kata yang lebih pendek atau lebih umum, atau buka salah satu mata kuliah ini."
          }
          aksi={
            <div className="flex max-w-lg flex-wrap justify-center gap-2">
              {hasil.saran?.matkul.map((m) => (
                <Link
                  key={m.slug}
                  href={`/matkul/${m.slug}`}
                  className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:border-ink"
                >
                  {m.nama} <span className="font-normal text-ink-soft">({m.jumlahCatatan})</span>
                </Link>
              ))}
              {disaring && (
                <Link
                  href={urlCari({ q: filter.q })}
                  className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold hover:border-ink"
                >
                  Hapus saringan
                </Link>
              )}
              <Link
                href={hasil.saran?.tautanJelajah ?? "/matkul"}
                className="rounded-full border border-ink bg-ink px-4 py-2 text-sm font-semibold text-white"
              >
                Lihat semua mata kuliah
              </Link>
            </div>
          }
        />
      )}
    </>
  );
}

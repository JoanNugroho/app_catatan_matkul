import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Kerangka } from "@/components/kerangka";
import { MatkulExplorer } from "@/components/matkul-explorer";
import { semesterDari } from "@/lib/cari";
import { daftarSemester, semuaMatkul } from "@/lib/kueri";

export const metadata: Metadata = {
  title: "Mata Kuliah",
  description: "Semua mata kuliah beserta rak catatannya.",
};

export default function MatkulPage({ searchParams }: PageProps<"/matkul">) {
  return (
    <div className="halaman-malam min-h-[calc(100lvh+14rem)]">
      <div className="pt-12 pb-24 sm:pb-32">
        <h1 className="px-5 text-center font-serif text-4xl font-bold tracking-tight sm:text-[56px] sm:leading-[1.05]">
          Mata kuliah
        </h1>
        <p className="mx-auto mt-3 max-w-lg px-5 text-center text-kertas-soft/80">
          Cari berdasarkan nama, kode, atau topik catatan. Saring per semester
          kalau sudah tahu mau ke mana.
        </p>
        <div className="mt-8">
          <Suspense fallback={<DaftarMemuat />}>
            <DaftarMatkul searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function DaftarMatkul({ searchParams }: Pick<PageProps<"/matkul">, "searchParams">) {
  await connection();
  const [daftar, semester, { semester: diminta }] = await Promise.all([semuaMatkul(), daftarSemester(), searchParams]);
  const awal = semesterDari(diminta, semester.map((s) => s.nomor));
  // key: tautan semester lain memulai saringannya dari awal
  return <MatkulExplorer key={awal ?? "semua"} daftar={daftar} semesterAwal={awal} />;
}

function DaftarMemuat() {
  return (
    <>
      <div className="mx-auto max-w-6xl px-5">
        <Kerangka className="h-12 bg-kertas/10 md:max-w-md" />
      </div>
      <div className="mt-12 flex justify-center gap-6 overflow-hidden">
        <Kerangka jumlah={5} className="aspect-[2/3] w-[68vw] max-w-[320px] shrink-0 bg-kertas/10 lg:w-[min(20vw,36svh)]" />
      </div>
    </>
  );
}

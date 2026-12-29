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
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-6xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Mata kuliah
        </h1>
        <p className="mt-2 max-w-lg text-ink-soft">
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
      <Kerangka className="h-12 bg-white md:max-w-md" />
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Kerangka jumlah={6} className="h-[320px] bg-white" />
      </div>
    </>
  );
}

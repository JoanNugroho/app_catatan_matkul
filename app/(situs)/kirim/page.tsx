import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormKirim } from "@/components/form-kirim";
import { Kerangka } from "@/components/kerangka";
import { semuaMatkul } from "@/lib/kueri";

export const metadata: Metadata = {
  title: "Kirim Catatan",
  description: "Bagikan catatan kuliahmu ke rak mata kuliah.",
};

export default function KirimPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-2xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Kirim catatan
        </h1>
        <p className="mt-2 text-ink-soft">
          Pilih mata kuliah dan pertemuannya, lalu tulis poin-poin pentingnya.
        </p>
        <div className="mt-8">
          <Suspense fallback={<Kerangka className="h-[560px] bg-white" />}>
            <Form />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

async function Form() {
  await connection();
  const daftar = await semuaMatkul();
  return <FormKirim daftar={daftar.map(({ slug, kode, nama }) => ({ slug, kode, nama }))} />;
}

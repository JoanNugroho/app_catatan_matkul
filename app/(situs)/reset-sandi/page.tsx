import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { FormResetSandi } from "@/components/form-sandi";
import { Kerangka } from "@/components/kerangka";

// token ada di alamatnya: jangan ikut terkirim ke situs lain atau masuk mesin pencari
export const metadata: Metadata = { title: "Sandi Baru", referrer: "no-referrer", robots: { index: false } };

export default function ResetSandiPage({ searchParams }: PageProps<"/reset-sandi">) {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-md px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Buat sandi baru</h1>
        <div className="mt-8">
          <Suspense fallback={<Kerangka className="h-[320px] bg-white" />}>
            {searchParams.then(({ token }) =>
              typeof token === "string" && token ? (
                <FormResetSandi key={token} token={token} />
              ) : (
                <EmptyState
                  judul="Tautannya tidak lengkap"
                  teks="Buka lagi tautan dari emailmu, atau minta tautan baru."
                  aksi={
                    <Link href="/lupa-sandi" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white">
                      Minta Tautan Baru
                    </Link>
                  }
                />
              ),
            )}
          </Suspense>
        </div>
      </div>
    </div>
  );
}

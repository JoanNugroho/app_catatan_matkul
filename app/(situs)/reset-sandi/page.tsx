import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { FormResetSandi } from "@/components/form-sandi";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";

// token ada di alamatnya: jangan ikut terkirim ke situs lain atau masuk mesin pencari
export const metadata: Metadata = { title: "Sandi Baru", referrer: "no-referrer", robots: { index: false } };

export default function ResetSandiPage({ searchParams }: PageProps<"/reset-sandi">) {
  return (
    <HalamanKertas judul="Buat sandi baru" lebar="max-w-md">
          <Suspense fallback={<Kerangka className="h-[320px] bg-lembar" />}>
            {searchParams.then(({ token }) =>
              typeof token === "string" && token ? (
                <FormResetSandi key={token} token={token} />
              ) : (
                <EmptyState
                  judul="Tautannya tidak lengkap"
                  teks="Buka lagi tautan dari emailmu, atau minta tautan baru."
                  aksi={
                    <Link href="/lupa-sandi" className="rounded-[3px] bg-ink px-5 py-2.5 text-sm font-semibold text-white">
                      Minta Tautan Baru
                    </Link>
                  }
                />
              ),
            )}
          </Suspense>
    </HalamanKertas>
  );
}

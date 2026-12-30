import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { FormUnggah } from "@/components/form-unggah";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { VerifikasiDulu } from "@/components/verifikasi-dulu";
import { penggunaSaatIni } from "@/lib/auth";
import { wajibVerifikasi } from "@/lib/email";
import { semuaMatkul } from "@/lib/kueri";
import { urlMasuk } from "@/lib/lanjut";
import { daftarTahunAjaran } from "@/lib/unggah";

export const metadata: Metadata = {
  title: "Unggah Catatan",
  description: "Bagikan catatan kuliahmu (PDF, JPG, atau PNG) ke rak mata kuliah.",
};

export default function KirimPage({ searchParams }: PageProps<"/kirim">) {
  return (
    <HalamanKertas judul="Unggah catatan" sub="Pilih berkasnya, isi keterangannya, lalu kirim untuk ditinjau admin.">
          <Suspense fallback={<Kerangka className="h-[560px] bg-lembar" />}>
            <Isi searchParams={searchParams} />
          </Suspense>
    </HalamanKertas>
  );
}

/** Yang belum boleh mengunggah diberi tahu di awal, bukan setelah mengisi semuanya (AB-05, AB-06). */
async function Isi({ searchParams }: Pick<PageProps<"/kirim">, "searchParams">) {
  await connection();
  const [u, { matkul }] = await Promise.all([penggunaSaatIni(), searchParams]);
  const matkulAwal = typeof matkul === "string" ? matkul : "";
  if (!u) {
    return (
      <EmptyState
        judul="Masuk dulu untuk mengunggah"
        teks={`Setiap catatan tercatat atas nama pengunggahnya. Belum punya akun? Buat dulu, gratis${wajibVerifikasi() ? ", lalu verifikasi emailmu" : ""}.`}
        aksi={
          <div className="flex flex-wrap justify-center gap-3">
            <Link href={urlMasuk(matkulAwal ? `/kirim?matkul=${encodeURIComponent(matkulAwal)}` : "/kirim")} className="rounded-[3px] border border-ink bg-ink px-5 py-2.5 text-sm font-semibold text-white">
              Masuk
            </Link>
            <Link
              href="/daftar"
              className="rounded-[3px] border border-line bg-lembar px-5 py-2.5 text-sm font-semibold hover:border-ink"
            >
              Buat akun
            </Link>
          </div>
        }
      />
    );
  }
  if (!u.emailTerverifikasi) return <VerifikasiDulu />;

  const daftar = await semuaMatkul();
  return (
    <FormUnggah
      key={u.id} // isian bertahan antar-halaman, tetapi tidak boleh terbawa ke akun lain
      daftar={daftar.map(({ slug, kode, nama, semester, prodi }) => ({ slug, kode, nama, semester, prodi }))}
      tahunAjaran={daftarTahunAjaran(new Date())}
      matkulAwal={matkulAwal}
    />
  );
}

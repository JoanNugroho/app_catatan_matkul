import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { HalamanKertas } from "@/components/halaman-kertas";
import { Kerangka } from "@/components/kerangka";
import { VerifikasiDulu } from "@/components/verifikasi-dulu";
import { penggunaSaatIni } from "@/lib/auth";
import { wajibVerifikasi } from "@/lib/email";
import { profilSaya } from "@/lib/profil";

export const metadata: Metadata = { title: "Verifikasi Email", robots: { index: false } };

export default function VerifikasiPage({ searchParams }: PageProps<"/verifikasi">) {
  return (
    <HalamanKertas judul="Verifikasi email" lebar="max-w-xl">
          <Suspense fallback={<Kerangka className="h-[300px] bg-lembar" />}>
            <Isi searchParams={searchParams} />
          </Suspense>
    </HalamanKertas>
  );
}

const tautan = (href: string, teks: string) => (
  <Link href={href} className="rounded-[3px] border border-ink bg-ink px-5 py-2.5 text-sm font-semibold text-white">
    {teks}
  </Link>
);

/**
 * Tujuan tautan di email (?hasil=) dan halaman pertama setelah mendaftar (SKPL-F-02).
 * Status akunnya sendiri yang dipercaya; `hasil` hanya dipakai kalau belum masuk atau tautannya gagal.
 */
async function Isi({ searchParams }: Pick<PageProps<"/verifikasi">, "searchParams">) {
  await connection();
  const [{ hasil }, u] = await Promise.all([searchParams, penggunaSaatIni()]);
  if (u?.emailTerverifikasi) {
    return (
      <EmptyState
        judul={wajibVerifikasi() ? "Emailmu sudah terverifikasi" : "Akunmu sudah aktif"}
        teks="Kamu sudah bisa mengunggah catatan."
        aksi={tautan("/kirim", "Unggah Catatan")}
      />
    );
  }
  if (u) {
    const { email } = await profilSaya(u.id);
    return hasil === "gagal" ? (
      <VerifikasiDulu
        judul="Tautan ini sudah tidak berlaku"
        teks="Tautan verifikasi berlaku 24 jam, dan hanya yang terakhir dikirim yang bisa dipakai. Minta yang baru di sini."
      />
    ) : (
      <VerifikasiDulu
        judul="Cek emailmu"
        teks={`Kami mengirim tautan verifikasi ke ${email}. Buka tautannya supaya kamu bisa mengunggah catatan. Tautannya berlaku 24 jam.`}
      />
    );
  }
  if (hasil === "berhasil") {
    return <EmptyState judul="Email berhasil diverifikasi" teks="Masuk untuk mulai mengunggah catatan." aksi={tautan("/masuk", "Masuk")} />;
  }
  return (
    <EmptyState
      judul={hasil === "gagal" ? "Tautan ini sudah tidak berlaku" : "Masuk dulu"}
      teks="Masuk ke akunmu untuk meminta tautan verifikasi yang baru."
      aksi={tautan("/masuk", "Masuk")}
    />
  );
}

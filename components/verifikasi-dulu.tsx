"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EmptyState } from "./empty-state";

/** Untuk akun yang emailnya belum terverifikasi: pengganti form unggah (AB-05) dan isi halaman /verifikasi. */
export function VerifikasiDulu({
  judul = "Verifikasi emailmu dulu",
  teks = "Hanya akun dengan email terverifikasi yang bisa mengunggah catatan. Buka tautan yang kami kirim ke emailmu, lalu kembali ke halaman ini. Tautannya berlaku 24\u00a0jam.",
}: {
  judul?: string;
  teks?: string;
}) {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  const [pesan, setPesan] = useState("");

  // tautannya biasanya dibuka di tab lain: cek ulang begitu pengguna kembali ke tab ini
  useEffect(() => {
    const cek = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", cek);
    return () => document.removeEventListener("visibilitychange", cek);
  }, [router]);

  async function kirimUlang() {
    setProses(true);
    const res = await fetch("/api/auth/verifikasi", { method: "POST" }).catch(() => null);
    const body = res?.ok ? null : await res?.json().catch(() => null);
    setProses(false);
    if (res?.ok) setPesan("Tautan baru sudah dikirim. Cek kotak masuk dan folder spam emailmu.");
    else if (res?.status === 409 || res?.status === 401) router.refresh(); // sudah terverifikasi, atau sesinya berakhir
    else setPesan(body?.pesan ?? "Tautan gagal dikirim. Periksa internetmu, lalu coba lagi.");
  }

  return (
    <EmptyState
      judul={judul}
      teks={teks}
      aksi={
        <>
          <button
            type="button"
            onClick={kirimUlang}
            disabled={proses}
            className="rounded-[3px] bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {proses ? "Mengirim…" : "Kirim ulang tautan"}
          </button>
          <p role="status" className="mt-3 max-w-sm text-sm text-ink-soft">
            {pesan}
          </p>
        </>
      }
    />
  );
}

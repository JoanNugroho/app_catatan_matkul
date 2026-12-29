"use client";

import Link from "next/link";
import { useState } from "react";
import { api, KotakPesan, type Galat } from "./data-klien";
import { gayaKartu, gayaTombol, gayaTombolBiasa, Isian } from "./formulir";

type Gagal = Error & { galat?: Galat };
export const KET_SANDI = "Minimal 8 karakter, berisi huruf dan angka.";

/** Minta tautan reset (SKPL-F-04). Jawabannya sama untuk email yang tidak terdaftar. */
export function FormLupaSandi() {
  const [gagal, setGagal] = useState<Gagal | null>(null);
  const [terkirim, setTerkirim] = useState("");
  const [proses, setProses] = useState(false);

  async function kirim(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setProses(true);
    setGagal(null);
    try {
      setTerkirim((await api("/api/auth/lupa-sandi", "POST", data)).pesan);
    } catch (e) {
      setGagal(e as Gagal);
    }
    setProses(false);
  }

  if (terkirim) {
    return (
      <div className={gayaKartu}>
        <h2 className="text-lg font-bold">Cek emailmu</h2>
        <p role="status" className="mt-2 text-sm leading-relaxed text-ink-soft">
          {terkirim} Kalau tidak ada di kotak masuk, cek folder spam.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/masuk" className={gayaTombol}>
            Kembali ke Masuk
          </Link>
          <button type="button" onClick={() => setTerkirim("")} className={gayaTombolBiasa}>
            Pakai email lain
          </button>
        </div>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={kirim} className={`${gayaKartu} space-y-5`}>
      <Isian name="email" label="Email" type="email" autoComplete="email" galat={gagal?.galat?.email} />
      {gagal && !gagal.galat && <KotakPesan pesan={{ teks: gagal.message, galat: true }} />}
      <button type="submit" disabled={proses} className={`${gayaTombol} w-full`}>
        {proses ? "Mengirim…" : "Kirim Tautan Reset"}
      </button>
      <p className="text-center text-sm text-ink-soft">
        Ingat sandinya?{" "}
        <Link href="/masuk" className="font-semibold text-ink hover:underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}

/** Buat sandi baru dari tautan email, sekali pakai (SKPL-F-04). */
export function FormResetSandi({ token }: { token: string }) {
  const [gagal, setGagal] = useState<Gagal | null>(null);
  const [tahap, setTahap] = useState<"isi" | "proses" | "selesai">("isi");

  async function kirim(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { password, ulang } = Object.fromEntries(new FormData(e.currentTarget));
    if (password !== ulang) {
      return setGagal(Object.assign(new Error(), { galat: { ulang: "Belum sama dengan sandi baru di atas." } }));
    }
    setTahap("proses");
    setGagal(null);
    try {
      await api("/api/auth/reset-sandi", "POST", { token, password });
      setTahap("selesai");
    } catch (e) {
      setGagal(e as Gagal);
      setTahap("isi");
    }
  }

  if (tahap === "selesai") {
    return (
      <div className={gayaKartu}>
        <h2 className="text-lg font-bold">Sandimu sudah diganti</h2>
        <p role="status" className="mt-2 text-sm leading-relaxed text-ink-soft">
          Semua perangkat yang tadinya masuk sudah dikeluarkan. Masuk lagi dengan sandi barumu.
        </p>
        <Link href="/masuk" className={`${gayaTombol} mt-6`}>
          Masuk
        </Link>
      </div>
    );
  }
  return (
    <form noValidate onSubmit={kirim} className={`${gayaKartu} space-y-5`}>
      <Isian
        name="password"
        label="Sandi baru"
        type="password"
        autoComplete="new-password"
        ket={KET_SANDI}
        galat={gagal?.galat?.password}
      />
      <Isian
        name="ulang"
        label="Ulangi sandi baru"
        type="password"
        autoComplete="new-password"
        galat={gagal?.galat?.ulang}
      />
      {gagal && !gagal.galat && (
        <div role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {gagal.message}{" "}
          <Link href="/lupa-sandi" className="font-semibold underline">
            Buka halaman lupa sandi
          </Link>
        </div>
      )}
      <button type="submit" disabled={tahap === "proses"} className={`${gayaTombol} w-full`}>
        {tahap === "proses" ? "Menyimpan…" : "Simpan Sandi Baru"}
      </button>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { jalurAman, urlDaftar, urlMasuk } from "@/lib/lanjut";

const input =
  "mt-1.5 h-11 w-full rounded-xl border border-isian bg-white px-3.5 text-sm outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-[#e5483b]";

const FIELD = {
  nama: { label: "Nama lengkap", type: "text", autoComplete: "name" },
  username: { label: "Username", type: "text", autoComplete: "username" },
  prodi: { label: "Program studi", type: "text", autoComplete: "off" },
  angkatan: { label: "Angkatan", type: "number", autoComplete: "off" },
  email: { label: "Email", type: "email", autoComplete: "email" },
  password: { label: "Sandi", type: "password", autoComplete: "current-password" },
} as const;

/** Tautan ke form satunya, membawa `?lanjut=` yang sedang dipakai. */
function TautanLain({ daftar, lanjut }: { daftar: boolean; lanjut: string | null }) {
  return (
    <Link href={daftar ? urlMasuk(lanjut) : urlDaftar(lanjut)} className="font-semibold text-ink hover:underline">
      {daftar ? "Masuk" : "Daftar"}
    </Link>
  );
}

function TautanLainBerlanjut({ daftar }: { daftar: boolean }) {
  return <TautanLain daftar={daftar} lanjut={useSearchParams().get("lanjut")} />;
}

/** Form registrasi & login; keduanya memanggil /api/auth/<mode>. */
export function FormAuth({ mode }: { mode: "masuk" | "daftar" }) {
  const router = useRouter();
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [proses, setProses] = useState(false);
  const daftar = mode === "daftar";
  const fields = daftar ? (["nama", "username", "prodi", "angkatan", "email", "password"] as const) : (["email", "password"] as const);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setProses(true);
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) ?? {};
    setProses(false);
    if (!res?.ok) {
      setGalat(
        res
          ? { _: body.pesan ?? "Terjadi kesalahan.", ...body.galat }
          : { _: "Koneksi terputus. Periksa internetmu, lalu coba lagi." },
      );
      return;
    }
    // halaman ini tetap tersimpan setelah ditinggalkan (cacheComponents): sandinya tidak boleh tertinggal
    form.reset();
    setGalat({});
    const lanjut = jalurAman(new URLSearchParams(location.search).get("lanjut"));
    router.push(daftar ? "/verifikasi" : (lanjut ?? (body.peran === "admin" ? "/admin" : "/")));
    router.refresh();
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="space-y-5 rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.05)] sm:p-8"
    >
      {fields.map((name) => {
        const f = FIELD[name];
        return (
          <div key={name}>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={name} className="text-sm font-semibold">
                {f.label}
              </label>
              {!daftar && name === "password" && (
                <Link href="/lupa-sandi" className="text-sm font-medium text-ink-soft underline underline-offset-2 hover:text-ink">
                  Lupa sandi?
                </Link>
              )}
            </div>
            <input
              id={name}
              name={name}
              type={f.type}
              required
              placeholder={name === "angkatan" ? "mis. 2024" : undefined}
              autoComplete={daftar && name === "password" ? "new-password" : f.autoComplete}
              aria-invalid={Boolean(galat[name])}
              aria-describedby={galat[name] ? `g-${name}` : undefined}
              className={input}
            />
            {galat[name] && (
              <p id={`g-${name}`} className="mt-1.5 text-xs text-[#c43a28]">
                {galat[name]}
              </p>
            )}
          </div>
        );
      })}

      {daftar && (
        <div>
          <label htmlFor="setujuSk" className="flex items-start gap-2.5 text-sm text-ink-soft">
            <input
              id="setujuSk"
              name="setujuSk"
              type="checkbox"
              required
              aria-invalid={Boolean(galat.setujuSk)}
              aria-describedby={galat.setujuSk ? "g-setujuSk" : undefined}
              className="mt-0.5 size-4 shrink-0 accent-ink"
            />
            <span>
              Aku setuju dengan{" "}
              <Link href="/syarat" target="_blank" className="font-semibold text-ink underline underline-offset-2">
                syarat dan ketentuan
              </Link>
              : catatan yang kubagikan karya sendiri, bukan buatan AI, dan
              tidak diperjualbelikan.
            </span>
          </label>
          {galat.setujuSk && (
            <p id="g-setujuSk" className="mt-1.5 text-xs text-[#c43a28]">
              {galat.setujuSk}
            </p>
          )}
        </div>
      )}

      {galat._ && (
        <p role="alert" className="rounded-xl bg-[#fde9e5] px-3.5 py-2.5 text-sm text-[#a6321f]">
          {galat._}
        </p>
      )}

      <button
        type="submit"
        disabled={proses}
        className="h-11 w-full rounded-full bg-ink text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
      >
        {proses ? "Memproses…" : daftar ? "Buat akun" : "Masuk"}
      </button>

      <p className="text-center text-sm text-ink-soft">
        {daftar ? "Sudah punya akun? " : "Belum punya akun? "}
        <Suspense fallback={<TautanLain daftar={daftar} lanjut={null} />}>
          <TautanLainBerlanjut daftar={daftar} />
        </Suspense>
      </p>
    </form>
  );
}

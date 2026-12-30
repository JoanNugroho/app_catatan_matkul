"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { jalurAman, urlDaftar, urlMasuk } from "@/lib/lanjut";
import { IsianSandi, type KendaliSandi } from "./isian-sandi";

const input =
  "h-11 w-full rounded-[3px] border border-isian bg-lembar px-3.5 text-sm outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-[#c43a28]";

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
    // tanpa gulir: panel cairnya yang membawa ke form satunya
    <Link scroll={false} href={daftar ? urlMasuk(lanjut) : urlDaftar(lanjut)} className="font-semibold text-ink hover:underline">
      {daftar ? "Masuk" : "Daftar"}
    </Link>
  );
}

function TautanLainBerlanjut({ daftar }: { daftar: boolean }) {
  return <TautanLain daftar={daftar} lanjut={useSearchParams().get("lanjut")} />;
}

/**
 * Form registrasi & login; keduanya memanggil /api/auth/<mode>. Di `PanggungMasuk` keduanya ada
 * di halaman yang sama, jadi id isiannya diberi awalan mode.
 */
export function FormAuth({ mode }: { mode: "masuk" | "daftar" }) {
  const router = useRouter();
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [proses, setProses] = useState(false);
  const sandiRef = useRef<KendaliSandi>(null);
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
    if (!res?.ok) {
      // sandinya yang ditolak: dilempar keluar dulu, baru pesannya muncul
      if (daftar ? body.galat?.password : res?.status === 401 || res?.status === 429) {
        if (!daftar) setGalat({});
        await sandiRef.current?.lempar();
        // langsung bisa diketik ulang, kecuali pengguna sudah pindah atau masih ada isian lain yang salah;
        // di HP papan ketiknya tidak dipaksa terbuka
        const kini = document.activeElement;
        const bebas = !kini || kini === document.body || form.contains(kini);
        if (bebas && Object.keys(body.galat ?? {}).length < 2 && matchMedia("(hover: hover)").matches) {
          form.querySelector<HTMLInputElement>('[name="password"]')?.focus({ preventScroll: true });
        }
      }
      setProses(false);
      setGalat(
        res
          ? { _: body.pesan ?? "Terjadi kesalahan.", ...body.galat }
          : { _: "Koneksi terputus. Periksa internetmu, lalu coba lagi." },
      );
      return;
    }
    setProses(false);
    // halaman ini tetap tersimpan setelah ditinggalkan (cacheComponents): sandinya tidak boleh tertinggal
    form.reset();
    setGalat({});
    const lanjut = jalurAman(new URLSearchParams(location.search).get("lanjut"));
    router.push(daftar && body.wajibVerifikasi ? "/verifikasi" : (lanjut ?? (body.peran === "admin" ? "/admin" : "/")));
    router.refresh();
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="grid gap-x-4 gap-y-4 sm:grid-cols-2"
    >
      {fields.map((name) => {
        const f = FIELD[name];
        const id = `${mode}-${name}`;
        const isian = {
          id,
          name,
          required: true,
          autoComplete: daftar && name === "password" ? "new-password" : f.autoComplete,
          "aria-invalid": Boolean(galat[name]),
          "aria-describedby": galat[name] ? `g-${id}` : undefined,
          className: input,
        };
        return (
          <div key={name} className={daftar ? undefined : "sm:col-span-2"}>
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={id} className="text-sm font-semibold">
                {f.label}
              </label>
              {!daftar && name === "password" && (
                <Link href="/lupa-sandi" className="text-sm font-medium text-ink-soft underline underline-offset-2 hover:text-ink">
                  Lupa sandi?
                </Link>
              )}
            </div>
            <div className="mt-1.5">
              {name === "password" ? (
                <IsianSandi ref={sandiRef} {...isian} />
              ) : (
                <input type={f.type} placeholder={name === "angkatan" ? "mis. 2024" : undefined} {...isian} />
              )}
            </div>
            {galat[name] && (
              <p id={`g-${id}`} className="mt-1.5 text-xs text-[#c43a28]">
                {galat[name]}
              </p>
            )}
          </div>
        );
      })}

      {daftar && (
        <div className="sm:col-span-2">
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

      {/* di form masuk tempatnya selalu disediakan: ruang tarik karetnya, dan tombolnya tidak melompat */}
      {!daftar && (
        <p role="alert" className="-my-1 min-h-6 text-sm leading-6 text-[#a6321f] sm:col-span-2">
          {galat._}
        </p>
      )}
      {daftar && galat._ && (
        <p role="alert" className="rounded-xl bg-[#fde9e5] sm:col-span-2 px-3.5 py-2.5 text-sm text-[#a6321f]">
          {galat._}
        </p>
      )}

      <button
        type="submit"
        disabled={proses}
        className="mt-1 h-11 w-full rounded-[3px] bg-ink sm:col-span-2 text-sm font-semibold text-white hover:bg-lampu hover:text-malam disabled:opacity-60"
      >
        {proses ? "Memproses…" : daftar ? "Buat akun" : "Masuk"}
      </button>

      <p className="text-center text-sm text-ink-soft sm:col-span-2">
        {daftar ? "Sudah punya akun? " : "Belum punya akun? "}
        <Suspense fallback={<TautanLain daftar={daftar} lanjut={null} />}>
          <TautanLainBerlanjut daftar={daftar} />
        </Suspense>
      </p>
    </form>
  );
}

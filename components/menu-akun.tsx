"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Bell, GearSix, Notebook, SignOut, SquaresFour, UserCircle } from "@phosphor-icons/react/dist/ssr";
import type { Warna } from "@/lib/warna";
import { keluarAkun } from "./data-klien";

export type Saya = {
  username: string;
  nama: string;
  peran: string;
  emailTerverifikasi: boolean;
  warna: Warna;
  foto?: string;
} | null;

export const MENU_AKUN = [
  { href: "/catatan-saya", label: "Catatan saya", Icon: Notebook },
  { href: "/notifikasi", label: "Notifikasi", Icon: Bell },
  { href: "/akun", label: "Pengaturan akun", Icon: GearSix },
];

/** Jumlah notifikasi yang belum dibaca. */
export function Jumlah({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="ml-1 inline-grid h-5 min-w-5 place-items-center rounded-full bg-[#c43a28] px-1.5 font-sans text-[11px] leading-none font-bold text-white tabular-nums">
      <span aria-hidden>{n > 99 ? "99+" : n}</span>
      <span className="sr-only">{n} notifikasi belum dibaca</span>
    </span>
  );
}

/** Keluar beserta pesan kalau gagal; dipakai menu akun dan menu HP. */
export function useKeluar() {
  const [galat, setGalat] = useState("");
  function keluar() {
    setGalat("");
    keluarAkun().catch((e: Error) => setGalat(`Gagal keluar. ${e.message}`));
  }
  return { galat, keluar, bersihkan: () => setGalat("") };
}

const butir = "flex items-center gap-2 px-3 py-2 hover:bg-kertas/10";

/**
 * Tombol nama beserta menu akunnya. Menunya popover supaya tergambar di lapisan teratas: tidak ikut miring
 * bersama kertas tempat tombolnya, tidak terpotong, dan bisa digeser agar tetap di dalam layar.
 */
export function MenuAkun({
  saya,
  belumDibaca,
  className,
  children,
}: {
  saya: NonNullable<Saya>;
  belumDibaca: number;
  className: string;
  children: React.ReactNode;
}) {
  const [buka, setBuka] = useState(false);
  const { galat, keluar, bersihkan } = useKeluar();
  const id = useId();
  const wadah = useRef<HTMLDivElement>(null);
  const tombol = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // halaman yang disembunyikan cacheComponents tidak boleh kembali dengan menu terbuka
  useLayoutEffect(() => () => setBuka(false), []);

  useLayoutEffect(() => {
    const p = panel.current;
    const t = tombol.current;
    if (!buka || !p || !t) return;
    p.showPopover();
    const letakkan = () => {
      const r = t.getBoundingClientRect();
      const kananMaks = document.documentElement.clientWidth - p.offsetWidth - 8;
      p.style.left = `${Math.max(8, Math.min(r.right - p.offsetWidth, kananMaks))}px`;
      p.style.top = `${r.bottom + 12}px`;
      p.style.maxHeight = `${window.innerHeight - r.bottom - 20}px`;
    };
    letakkan();
    window.addEventListener("resize", letakkan);
    window.addEventListener("scroll", letakkan, { passive: true });
    return () => {
      window.removeEventListener("resize", letakkan);
      window.removeEventListener("scroll", letakkan);
    };
  }, [buka]);

  // menu tertutup saat klik di luar atau tekan Esc
  useEffect(() => {
    if (!buka) return;
    const klik = (e: MouseEvent) => {
      if (!wadah.current?.contains(e.target as Node)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setBuka(false);
      tombol.current?.focus();
    };
    document.addEventListener("mousedown", klik);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", klik);
      document.removeEventListener("keydown", esc);
    };
  }, [buka]);

  return (
    <div ref={wadah}>
      <button
        ref={tombol}
        type="button"
        onClick={() => {
          bersihkan();
          setBuka((v) => !v);
        }}
        aria-expanded={buka}
        aria-controls={buka ? id : undefined}
        className={className}
      >
        {children}
      </button>
      {buka && (
        <div
          ref={panel}
          id={id}
          popover="manual"
          // tautan ke halaman yang sedang dibuka tidak mengganti alamat, jadi menunya ditutup di sini
          onClick={(e) => (e.target as Element).closest("a") && setBuka(false)}
          className="label-adegan fixed inset-auto m-0 w-56 overflow-y-auto border-0 p-1.5 text-sm"
        >
          <p className="truncate px-3 py-2 text-xs text-kertas-soft">{saya.nama}</p>
          <Link href={`/profil/${saya.username}`} className={butir}>
            <UserCircle aria-hidden /> Profil saya
          </Link>
          {MENU_AKUN.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={butir}>
              <Icon aria-hidden /> {label}
              {href === "/notifikasi" && <Jumlah n={belumDibaca} />}
            </Link>
          ))}
          {saya.peran === "admin" && (
            <Link href="/admin" className={butir}>
              <SquaresFour aria-hidden /> Dashboard admin
            </Link>
          )}
          <button type="button" onClick={keluar} className={`${butir} w-full text-left`}>
            <SignOut aria-hidden /> Keluar
          </button>
          {galat && (
            <p role="alert" className="mt-1 rounded-lg bg-[#fde9e5] px-3 py-2 text-xs text-[#a6321f]">
              {galat}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

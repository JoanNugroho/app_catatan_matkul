"use client";

import Form from "next/form";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useId, useRef, useState } from "react";
import {
  ArrowSquareOut,
  Books,
  CalendarBlank,
  CaretRight,
  CheckCircle,
  Clock,
  DotsThree,
  Flag,
  MagnifyingGlass,
  Notebook,
  Plus,
  SignOut,
  SquaresFour,
  Users,
  XCircle,
} from "@phosphor-icons/react/dist/ssr";
import type { IkonMatkul, MataKuliah } from "@/lib/data";
import { IKON, type AKSI_LAPORAN, type AKSI_MODERASI, STATUS_CATATAN, STATUS_LAPORAN, WARNA } from "@/lib/validasi";
import { palet, type Warna } from "@/lib/warna";
import { Avatar } from "./avatar";
import { DaftarBerhalaman } from "./daftar-berhalaman";
import { EmptyState } from "./empty-state";
import { IkonMatkulIcon } from "./ikon-matkul";
import { LogoStiker } from "./navbar";
import {
  api,
  DITOLAK,
  GagalMuat,
  keluarAkun,
  PesanMengambang,
  UBAH,
  useData,
  type Aksi,
  type Galat,
  type Pesan,
} from "./data-klien";
import { LABEL_KATEGORI } from "./tombol-lapor";

type Semester = { nomor: number; nama: string; jumlahMatkul: number };
export type StatusCatatan = (typeof STATUS_CATATAN)[number];
type StatusLaporan = (typeof STATUS_LAPORAN)[number];
type CatatanAdmin = {
  id: string;
  judul: string;
  pertemuan: number;
  status: StatusCatatan;
  matkul: { slug: string; nama: string; warna: Warna; ikon: IkonMatkul };
  penulis: { username: string; nama: string };
  diperbarui: string;
};
type Laporan = {
  id: number;
  kategori: keyof typeof LABEL_KATEGORI;
  keterangan: string;
  status: StatusLaporan;
  dibuat: string;
  pelapor: { username: string; nama: string };
};
/** Semua laporan untuk satu catatan. */
type GrupLaporan = {
  catatan: { id: string; judul: string; status: StatusCatatan };
  terbuka: number;
  laporan: Laporan[];
};

/* ---------------- gaya bersama ---------------- */

const tombol =
  "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[3px] px-4 text-[13px] font-semibold whitespace-nowrap transition-colors active:translate-y-px disabled:pointer-events-none disabled:opacity-45 sm:h-9";
export const tombolInk = `${tombol} bg-ink text-white hover:bg-lampu hover:text-malam`;
export const tombolGaris = `${tombol} border border-line bg-lembar text-ink hover:border-ink aria-expanded:border-ink`;
export const tombolHapus = `${tombol} border border-line bg-lembar text-danger hover:border-danger hover:bg-danger hover:text-white`;

const WARNA_KATEGORI: Record<Laporan["kategori"], Warna> = {
  hak_cipta: "rose",
  buatan_ai: "teal",
  tidak_pantas: "coral",
  salah_kategori: "blue",
  berkas_rusak: "amber",
  lainnya: "violet",
};

const tanggal = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

/* ---------------- kerangka ---------------- */

const MENU = [
  { href: "/admin", label: "Ringkasan", Icon: SquaresFour },
  { href: "/admin/laporan", label: "Laporan", Icon: Flag, hitung: "laporan" },
  { href: "/admin/catatan", label: "Moderasi catatan", Icon: Notebook, hitung: "catatan" },
  { href: "/admin/pengguna", label: "Pengguna", Icon: Users },
  { href: "/admin/matkul", label: "Mata kuliah", Icon: Books },
  { href: "/admin/semester", label: "Semester", Icon: CalendarBlank },
] as const;

const PAKU = { "--paku-x": "50%", "--warna-paku": "#d64532", top: -5 } as React.CSSProperties;

const tombolIkon = "grid size-9 place-items-center rounded-[3px] text-kertas-soft transition-colors hover:bg-kertas/10 hover:text-kertas";

export function MemuatShell() {
  return (
    <div className="min-h-screen bg-malam pt-60 lg:pl-[260px]" role="status">
      <span className="sr-only">Memuat dashboard…</span>
      <div className="h-[calc(100vh-15rem)] animate-pulse bg-kertas/10" />
    </div>
  );
}

/** Kerangka dashboard: sidebar dan kepala halaman di latar malam, isinya di atas kertas. */
export function ShellAdmin({ nama, children }: { nama: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [jumlah, setJumlah] = useState({ laporan: 0, catatan: 0 });
  const [gagalKeluar, setGagalKeluar] = useState<Pesan>(null);
  const tutupGagalKeluar = useCallback(() => setGagalKeluar(null), []);

  // peran bisa dicabut saat panel terbuka: layout mengeceknya lagi di server
  useEffect(() => {
    const cekUlang = () => router.refresh();
    window.addEventListener(DITOLAK, cekUlang);
    return () => window.removeEventListener(DITOLAK, cekUlang);
  }, [router]);

  useEffect(() => {
    const hitung = () =>
      Promise.all([api("/api/laporan?status=Terbuka"), api("/api/catatan?status=Menunggu")]).then(
        ([l, c]) => setJumlah({ laporan: l.length, catatan: c.length }),
        () => {},
      );
    hitung();
    window.addEventListener(UBAH, hitung);
    return () => window.removeEventListener(UBAH, hitung);
  }, []);

  // di HP menu jadi strip geser; pastikan item aktif terlihat
  useEffect(() => {
    document.querySelector('nav[aria-label="Dashboard"] [aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  async function keluar() {
    setGagalKeluar(null);
    try {
      await keluarAkun();
    } catch (e) {
      setGagalKeluar({ teks: (e as Error).message, galat: true });
    }
  }

  return (
    <div className="min-h-screen bg-malam lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="flex text-kertas flex-col px-4 pt-4 pb-3 lg:sticky lg:top-0 lg:h-screen lg:px-5 lg:pt-7 lg:pb-6">
        <div className="flex items-center justify-between px-1">
          <LogoStiker beranda={false} />
          <div className="flex gap-1 lg:hidden">
            <Link href="/cari" aria-label="Cari catatan" title="Cari catatan" className={tombolIkon}>
              <MagnifyingGlass size={18} aria-hidden />
            </Link>
            <button type="button" onClick={keluar} aria-label="Keluar" title="Keluar" className={tombolIkon}>
              <SignOut size={18} aria-hidden />
            </button>
          </div>
        </div>

        <Form
          role="search"
          action="/cari"
          className="mt-6 hidden h-10 items-center gap-2 rounded-[3px] border border-kertas/40 bg-malam-2 px-3.5 focus-within:outline-2 focus-within:outline-lampu lg:flex"
        >
          <MagnifyingGlass size={16} aria-hidden className="shrink-0 text-kertas-soft" />
          <input
            name="q"
            type="search"
            enterKeyHint="search"
            maxLength={120}
            aria-label="Cari catatan"
            placeholder="Cari catatan"
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none! placeholder:text-kertas-soft/80"
          />
        </Form>

        <nav aria-label="Dashboard" className="-mx-4 mt-2 overflow-x-auto px-4 pt-2 pb-1 [scrollbar-width:none] lg:mx-0 lg:mt-6 lg:overflow-visible lg:px-0">
          <ul className="flex gap-1 lg:flex-col">
            {MENU.map((m) => {
              const aktif = m.href === "/admin" ? pathname === m.href : pathname.startsWith(m.href);
              const n = "hitung" in m ? jumlah[m.hitung] : 0;
              return (
                <li key={m.href} className="shrink-0">
                  <Link
                    href={m.href}
                    aria-current={aktif ? "page" : undefined}
                    className={`relative flex h-11 items-center gap-3 rounded-[2px] px-3.5 text-sm whitespace-nowrap transition-colors ${
                      aktif ? "bg-kertas font-semibold text-malam lg:-rotate-1" : "text-kertas hover:bg-kertas/10"
                    }`}
                  >
                    {/* menu yang aktif = kertas yang ditancap paku payung, seperti navbar situs */}
                    {aktif && <span aria-hidden className="paku-payung" style={PAKU} />}
                    <m.Icon size={18} aria-hidden weight={aktif ? "fill" : "regular"} />
                    {m.label}
                    {n > 0 && (
                      <span className="relative ml-auto grid h-6 min-w-6 place-items-center rounded-[2px] bg-lampu px-1.5 text-xs font-bold text-malam tabular-nums">
                        <span aria-hidden>{n}</span>
                        <span className="sr-only">, {n} menunggu</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-auto hidden lg:block">
          <Link
            href="/"
            className="flex h-11 items-center gap-3 rounded-[3px] px-3.5 text-sm transition-colors hover:bg-kertas/10"
          >
            <ArrowSquareOut size={18} aria-hidden /> Lihat situs
          </Link>
          <div className="mt-4 flex items-center gap-3 border-t border-kertas/15 px-2 pt-5">
            <Avatar nama={nama} warna="amber" size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{nama}</p>
              <p className="text-xs text-kertas-soft/80">Admin</p>
            </div>
            <button type="button" onClick={keluar} aria-label="Keluar" title="Keluar" className={tombolIkon}>
              <SignOut size={18} aria-hidden />
            </button>
          </div>
        </div>
      </aside>

      {/* ruang tambahan selama ada pesan mengambang, supaya tombol terbawah tetap bisa digulir ke atasnya */}
      <main tabIndex={-1} className="flex min-w-0 flex-col outline-none! has-[[data-pesan]]:bg-kertas has-[[data-pesan]]:pb-28">
        {children}
        <PesanMengambang pesan={gagalKeluar} tutup={tutupGagalKeluar} />
      </main>
    </div>
  );
}

/** Jalur ke halaman di bawah sebuah menu, di atas latar malam. */
export function RemahAdmin({ judul }: { judul: string }) {
  const pathname = usePathname();
  const menu = MENU.findLast((m) => pathname.startsWith(m.href)) ?? MENU[0];
  const induk = [{ href: "/admin", label: "Admin" }, ...(pathname === menu.href ? [] : [menu])];
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex min-w-0 items-center gap-2 text-sm">
        {induk.map((m) => (
          <Fragment key={m.href}>
            <li className="shrink-0">
              <Link href={m.href} className="text-kertas-soft underline-offset-4 transition-colors hover:text-kertas hover:underline">
                {m.label}
              </Link>
            </li>
            <li aria-hidden className="shrink-0 text-kertas-soft">
              <CaretRight size={12} />
            </li>
          </Fragment>
        ))}
        <li aria-current="page" className="min-w-0 truncate font-medium text-kertas">
          {judul}
        </li>
      </ol>
    </nav>
  );
}

/** Judul di atas latar malam, lembar pertama naik menutupi batas malam dan kertas (sama dengan HalamanKertas). */
export function HalamanAdmin({ judul, sub, children }: { judul: string; sub: string; children: React.ReactNode }) {
  return (
    <>
      <header className="bg-malam px-4 pt-8 pb-24 text-kertas sm:px-8 lg:px-10 lg:pt-12">
        <div className="mx-auto max-w-[1200px]">
          <h1 className="text-[40px] leading-[1.05] font-bold tracking-tight text-balance sm:text-[52px]">{judul}</h1>
          <p className="mt-3 max-w-[56ch] text-kertas-soft/85 sm:text-[17px]">{sub}</p>
        </div>
      </header>
      <div className="flex-1 bg-kertas px-4 pb-16 text-ink sm:px-8 lg:px-10">
        <div className="relative -top-14 mx-auto max-w-[1200px] space-y-5">{children}</div>
      </div>
    </>
  );
}

/** Satu lembar kertas. `jumlah` tampil sebagai angka poster; `senyap` = judulnya hanya untuk pembaca layar. */
export function Bagian({
  judul,
  jumlah,
  senyap = false,
  aksi,
  chips,
  children,
}: {
  judul: string;
  jumlah?: number;
  senyap?: boolean;
  aksi?: React.ReactNode;
  chips?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-[4px] bg-lembar p-4 shadow-kertas sm:p-6">
      <div className={`mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line pb-4 ${senyap && !aksi && !chips ? "sr-only" : ""}`}>
        <h2 id={id} className={senyap ? "sr-only" : "flex min-w-0 flex-1 basis-60 items-center gap-3 text-[21px] leading-tight font-bold tracking-tight"}>
          {jumlah !== undefined && (
            <span aria-hidden className="font-poster text-[48px] leading-none font-normal tracking-normal text-lampu-tua">
              {jumlah}
            </span>
          )}
          <span>
            {judul}
            {jumlah !== undefined && <span className="sr-only"> ({jumlah})</span>}
          </span>
        </h2>
        {chips && <div className="min-w-0 flex-1 basis-full sm:basis-0">{chips}</div>}
        {aksi && <div className={senyap ? "ml-auto" : undefined}>{aksi}</div>}
      </div>
      {children}
    </section>
  );
}

function Chips<T extends string>({
  label,
  nilai,
  opsi,
  ubah,
}: {
  label: string;
  nilai: T;
  opsi: { v: T; l: string }[];
  ubah: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="-m-1 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none] sm:flex-wrap">
      {opsi.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={nilai === o.v}
          onClick={() => ubah(o.v)}
          className={`${tombol} border ${
            nilai === o.v ? "border-lampu bg-lampu text-malam" : "border-line text-ink-soft hover:border-ink hover:text-ink"
          }`}
        >
          {o.l}
        </button>
      ))}
    </div>
  );
}

function Memuat() {
  return (
    <div className="space-y-4" role="status">
      <span className="sr-only">Memuat…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[84px] animate-pulse rounded-[3px] bg-chip" />
      ))}
    </div>
  );
}

const PER_HALAMAN = 20;

/** Memuat / gagal / kosong / isi untuk daftar baris. `batas` = cuplikan tanpa paginasi. */
function Daftar<T>({
  q,
  kosong,
  batas,
  children,
}: {
  q: { data: T[] | null; gagal: string; muat: () => unknown };
  kosong: { judul: string; teks: string };
  batas?: number;
  children: (item: T) => React.ReactNode;
}) {
  const [halaman, setHalaman] = useState(1);
  const total = Math.max(1, Math.ceil((q.data?.length ?? 0) / PER_HALAMAN));
  // isi halaman terakhir baru saja habis
  if (q.data && halaman > total) setHalaman(total);

  if (q.gagal) return <GagalMuat pesan={q.gagal} muat={q.muat} />;
  if (!q.data) return <Memuat />;
  if (!q.data.length) return <EmptyState judul={kosong.judul} teks={kosong.teks} className="shadow-none!" />;
  const awal = batas ? 0 : (halaman - 1) * PER_HALAMAN;
  return (
    <DaftarBerhalaman halaman={halaman} total={batas ? 1 : total} onPilih={setHalaman} className="scroll-mt-4">
      <ul className="divide-y divide-line">{q.data.slice(awal, awal + (batas ?? PER_HALAMAN)).map(children)}</ul>
    </DaftarBerhalaman>
  );
}

/* ---------------- baris antrean ---------------- */

type ItemMenu = {
  label: string;
  jalankan: (alasan: string) => void;
  nonaktif?: boolean;
  bahaya?: boolean;
  konfirmasi?: string;
  /** minta alasan dulu; dikirim ke kontributor (AB-10) */
  butuhAlasan?: boolean;
};

/** onInput isian alasan: spasi saja ditahan di form, sama dengan aturan server (AB-10). */
export function wajibBeralasan(e: React.InputEvent<HTMLTextAreaElement>) {
  const t = e.currentTarget;
  t.setCustomValidity(t.value.trim() ? "" : "Isi alasannya dulu. Alasan ini dikirim ke kontributor.");
}

/** Tombol aksi, dan isian alasan untuk aksi yang membutuhkannya (AB-10). */
function PilihanAksi({ id, menu, selesai }: { id?: string; menu: ItemMenu[]; selesai: () => void }) {
  const [minta, setMinta] = useState<ItemMenu | null>(null);
  const alasanId = useId();
  if (minta) {
    return (
      <form
        id={id}
        className="mt-3 rounded-[3px] bg-canvas p-4"
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          setMinta(null);
          selesai();
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const alasan = String(new FormData(e.currentTarget).get("alasan")).trim();
          setMinta(null);
          selesai();
          minta.jalankan(alasan);
        }}
      >
        <label htmlFor={alasanId} className="text-sm font-semibold text-ink">
          Alasan <span className="font-normal text-ink-soft">(dikirim ke kontributor)</span>
        </label>
        <textarea
          id={alasanId}
          name="alasan"
          required
          autoFocus
          rows={2}
          maxLength={300}
          onInput={wajibBeralasan}
          className="mt-1.5 block w-full rounded-[3px] border border-isian bg-lembar px-3 py-2 text-base outline-none focus:border-ink sm:text-sm"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" className={minta.bahaya ? `${tombol} bg-danger text-white` : tombolInk}>
            {minta.label}
          </button>
          <button
            type="button"
            onClick={() => {
              setMinta(null);
              selesai();
            }}
            className={tombolGaris}
          >
            Batal
          </button>
        </div>
      </form>
    );
  }
  return (
    <div id={id} className="mt-3 flex flex-wrap gap-2">
      {menu.map((m) => (
        <button
          key={m.label}
          type="button"
          disabled={m.nonaktif}
          onClick={() => {
            if (m.konfirmasi && !confirm(m.konfirmasi)) return;
            if (m.butuhAlasan) return setMinta(m);
            selesai();
            m.jalankan("");
          }}
          className={m.bahaya ? tombolHapus : tombolGaris}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Satu baris daftar admin. Aksinya di balik tombol "…"; `langsung` = selalu tampil, untuk baris yang memang
 * menunggu keputusan di tempat; `padat` = untuk daftar panjang yang disusun dua kolom.
 */
function BarisAksi({
  sampul,
  judul,
  ket,
  kanan,
  menu,
  langsung = false,
  padat = false,
  children,
}: {
  sampul: React.ReactNode;
  judul: string;
  ket: React.ReactNode;
  kanan: React.ReactNode;
  menu: ItemMenu[];
  langsung?: boolean;
  padat?: boolean;
  children?: React.ReactNode;
}) {
  const [buka, setBuka] = useState(false);
  const menuId = useId();
  const pemicu = useRef<HTMLButtonElement>(null);
  const isi = useRef<HTMLDivElement>(null);

  function tutup() {
    setBuka(false);
    (pemicu.current ?? isi.current)?.focus();
  }

  return (
    <li className={`@container ${padat ? "min-w-0 border-t border-line py-3" : "py-4 first:pt-0 last:pb-0"}`}>
      <article onKeyDown={(e) => e.key === "Escape" && buka && tutup()} className="flex gap-4">
        {sampul}
        <div ref={isi} tabIndex={-1} className="min-w-0 flex-1 outline-none!">
          <div
            className={`flex flex-col gap-3 ${
              padat ? "@sm:min-h-[52px] @sm:flex-row @sm:items-center" : "@2xl:min-h-[52px] @2xl:flex-row @2xl:items-center"
            }`}
          >
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <h3 className="font-serif text-[17px] leading-snug font-bold tracking-tight text-ink">{judul}</h3>
              <div className="mt-1 text-[13px] leading-relaxed text-ink-soft">{ket}</div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {kanan}
              {!langsung && (
                <button
                  ref={pemicu}
                  type="button"
                  aria-label={`Aksi untuk ${judul}`}
                  aria-expanded={buka}
                  aria-controls={buka ? menuId : undefined}
                  onClick={() => setBuka((v) => !v)}
                  className="grid size-10 place-items-center rounded-[3px] border border-line text-ink transition-colors hover:border-ink aria-expanded:border-ink sm:size-9"
                >
                  <DotsThree size={20} weight="bold" aria-hidden />
                </button>
              )}
            </div>
          </div>
          {children}
          {(buka || langsung) && <PilihanAksi id={menuId} menu={menu} selesai={tutup} />}
        </div>
      </article>
    </li>
  );
}

/** Punggung kertas kusut dengan angka poster, sama dengan kartu catatan di situs. */
function Punggung({ warna, atas, angka }: { warna: Warna; atas: string; angka: number }) {
  return (
    <div
      className="relative flex h-[84px] w-16 shrink-0 flex-col items-center justify-center overflow-hidden text-kertas @2xl:w-20"
      style={{ background: palet(warna).dark }}
    >
      <span className="text-xs font-semibold">{atas}</span>
      <span className="mt-1 font-poster text-[36px] leading-none">{angka}</span>
      <span aria-hidden className="poster-kusut" />
    </div>
  );
}

const NADA = {
  Disetujui: "ok",
  Ditindaklanjuti: "ok",
  Menunggu: "wait",
  Terbuka: "wait",
  Ditolak: "danger",
  Disembunyikan: "danger",
  Dihapus: "danger",
} as const;

export function PilStatus({ status, awalan = "" }: { status: keyof typeof NADA; awalan?: string }) {
  const n = NADA[status];
  const Icon = n === "ok" ? CheckCircle : n === "wait" ? Clock : XCircle;
  return (
    <span
      className={`inline-flex h-7 items-center gap-1.5 rounded-[3px] px-2.5 text-xs font-semibold whitespace-nowrap text-ink ${
        n === "ok" ? "bg-ok-soft" : n === "wait" ? "bg-wait-soft" : "bg-danger-soft"
      }`}
    >
      <Icon size={14} weight="fill" aria-hidden className={n === "ok" ? "text-ok" : n === "wait" ? "text-wait" : "text-danger"} />
      {awalan}
      {status}
    </span>
  );
}

function TautanCatatan({ id, judul, label, utama = false }: { id: string; judul: string; label: string; utama?: boolean }) {
  return (
    <Link
      href={`/admin/catatan/${id}`}
      aria-label={`${label} ${judul}`}
      className={utama ? tombolInk : tombolGaris}
    >
      {label}
    </Link>
  );
}

/** `ringkas` = cuplikan di Ringkasan: aksinya di balik tombol "…". */
function BarisLaporan({ g, aksi, ringkas = false }: { g: GrupLaporan; aksi: Aksi; ringkas?: boolean }) {
  const { catatan, laporan, terbuka } = g;
  // sama dengan aturan moderasi: hanya catatan yang tampil (atau sudah disembunyikan) yang bisa disembunyikan
  const bisaSembunyi = catatan.status === "Disetujui" || catatan.status === "Disembunyikan";
  const tangani = (a: (typeof AKSI_LAPORAN)[number], ok: string) => (alasan: string) =>
    aksi(() => api(`/api/catatan/${catatan.id}/laporan`, "POST", { aksi: a, alasan }), ok);
  // sama dengan akibatnya di lib/laporan.ts
  const akibatTolak =
    catatan.status === "Disetujui"
      ? "catatan tetap tampil"
      : catatan.status === "Disembunyikan"
        ? "catatan ditampilkan lagi"
        : `catatan masih berstatus ${catatan.status}`;
  return (
    <BarisAksi
      langsung={terbuka > 0 && !ringkas}
      sampul={<Punggung warna={WARNA_KATEGORI[laporan[0].kategori]} atas="Laporan" angka={laporan.length} />}
      judul={catatan.judul}
      ket={`${terbuka ? `${terbuka} belum ditangani` : "Sudah ditangani"}, sejak ${tanggal(laporan[0].dibuat)}`}
      kanan={
        <>
          <PilStatus status={catatan.status} awalan="Catatan " />
          <TautanCatatan id={catatan.id} judul={catatan.judul} label="Lihat" />
        </>
      }
      menu={[
        { label: "Tolak laporan", nonaktif: !terbuka, jalankan: tangani("tolak", `Laporan ditolak, ${akibatTolak}.`) },
        {
          label: catatan.status === "Disembunyikan" ? "Tetap sembunyikan" : "Sembunyikan catatan",
          nonaktif: !terbuka || !bisaSembunyi,
          butuhAlasan: true,
          jalankan: tangani("sembunyikan", "Catatan disembunyikan dan laporan ditindaklanjuti."),
        },
        {
          label: "Hapus catatan",
          bahaya: true,
          nonaktif: !terbuka,
          butuhAlasan: true,
          jalankan: tangani("hapus", "Catatan dihapus dan laporan ditindaklanjuti."),
        },
      ]}
    >
      {terbuka > 0 && (catatan.status === "Menunggu" || catatan.status === "Ditolak") && (
        <p className="mt-3 text-[13px] leading-relaxed text-ink">
          Catatan ini sedang tidak tampil, jadi tidak perlu disembunyikan.{" "}
          <Link href={`/admin/catatan/${catatan.id}`} className="font-semibold underline underline-offset-2">
            {catatan.status === "Menunggu" ? "Tinjau catatannya" : "Lihat tinjauannya"}
          </Link>
        </p>
      )}
      <div
        tabIndex={0}
        role="region"
        aria-label={`Daftar laporan untuk ${catatan.judul}`}
        className="mt-3 max-h-48 overflow-y-auto border-l-2 border-line pl-3 focus-visible:-outline-offset-2!"
      >
        <ul className="space-y-2 text-[13px] leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
          {laporan.map((l) => (
            <li key={l.id}>
              <span className="font-semibold text-ink">{LABEL_KATEGORI[l.kategori]}</span> dari {l.pelapor.nama} ({l.status.toLowerCase()})
              {l.keterangan && <span className="block text-ink">“{l.keterangan}”</span>}
            </li>
          ))}
        </ul>
      </div>
    </BarisAksi>
  );
}

/** `diperbarui` ikut dikirim supaya keputusan tidak jatuh ke versi yang belum dilihat admin (AB-02). */
export const moderasi = (c: { id: string; diperbarui: string }, aksi: (typeof AKSI_MODERASI)[number], alasan = "") =>
  api(`/api/catatan/${c.id}/moderasi`, "POST", { aksi, alasan, versi: c.diperbarui }).catch((e) => {
    if (e.status === 409) window.dispatchEvent(new Event(UBAH)); // datanya basi: tampilkan yang terbaru
    throw e;
  });

function BarisCatatan({ c, aksi }: { c: CatatanAdmin; aksi: Aksi }) {
  const ubah = (a: (typeof AKSI_MODERASI)[number], ok: string) => (alasan: string) => aksi(() => moderasi(c, a, alasan), ok);
  return (
    <BarisAksi
      sampul={<Punggung warna={c.matkul.warna} atas="Pert." angka={c.pertemuan} />}
      judul={c.judul}
      ket={
        <>
          <span className="font-semibold" style={{ color: palet(c.matkul.warna).dark }}>
            {c.matkul.nama}
          </span>{" "}
          oleh {c.penulis.nama}
        </>
      }
      kanan={
        <>
          <PilStatus status={c.status} />
          <TautanCatatan id={c.id} judul={c.judul} label={c.status === "Menunggu" ? "Tinjau" : "Lihat"} utama={c.status === "Menunggu"} />
        </>
      }
      menu={[
        { label: "Setujui", nonaktif: c.status !== "Menunggu", jalankan: ubah("setujui", "Catatan disetujui.") },
        { label: "Tolak", nonaktif: c.status !== "Menunggu", butuhAlasan: true, jalankan: ubah("tolak", "Catatan ditolak.") },
        c.status === "Disembunyikan"
          ? { label: "Pulihkan", jalankan: ubah("pulihkan", "Catatan ditampilkan lagi.") }
          : {
              label: "Sembunyikan",
              nonaktif: c.status !== "Disetujui",
              butuhAlasan: true,
              jalankan: ubah("sembunyikan", "Catatan disembunyikan."),
            },
        {
          label: "Hapus",
          bahaya: true,
          nonaktif: c.status === "Dihapus",
          butuhAlasan: true,
          jalankan: ubah("hapus", "Catatan dihapus."),
        },
      ]}
    />
  );
}

/* ---------------- Ringkasan ---------------- */

export function Ringkasan() {
  const lap = useData<GrupLaporan[]>("/api/laporan?status=Terbuka");
  const cat = useData<CatatanAdmin[]>("/api/catatan?status=Menunggu");
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Bagian
        judul="Catatan yang dilaporkan"
        jumlah={lap.data?.length}
        aksi={
          <Link href="/admin/laporan" className={tombolGaris}>
            Semua laporan <CaretRight size={12} aria-hidden />
          </Link>
        }
      >
        <Daftar q={lap} batas={3} kosong={{ judul: "Tidak ada laporan terbuka", teks: "Laporan dari tombol “Laporkan catatan” di halaman catatan muncul di sini." }}>
          {(g) => <BarisLaporan key={g.catatan.id} g={g} aksi={lap.aksi} ringkas />}
        </Daftar>
      </Bagian>
      <Bagian
        judul="Menunggu tinjauan"
        jumlah={cat.data?.length}
        aksi={
          <Link href="/admin/catatan" className={tombolGaris}>
            Semua catatan <CaretRight size={12} aria-hidden />
          </Link>
        }
      >
        <Daftar q={cat} batas={3} kosong={{ judul: "Semua catatan sudah ditinjau", teks: "Catatan baru dari halaman Kirim Catatan akan menunggu di sini." }}>
          {(c) => <BarisCatatan key={c.id} c={c} aksi={lap.aksi} />}
        </Daftar>
      </Bagian>
      <PesanMengambang pesan={lap.pesan} tutup={lap.tutupPesan} />
    </div>
  );
}

/* ---------------- Laporan ---------------- */

export function ModerasiLaporan() {
  const [status, setStatus] = useState<StatusLaporan | "">("Terbuka");
  const q = useData<GrupLaporan[]>(`/api/laporan${status ? `?status=${status}` : ""}`);
  return (
    <Bagian
      judul="Daftar laporan"
      senyap
      chips={
        <Chips
          label="Saring status laporan"
          nilai={status}
          ubah={setStatus}
          opsi={[...STATUS_LAPORAN.map((s) => ({ v: s, l: s })), { v: "" as const, l: "Semua" }]}
        />
      }
    >
      <PesanMengambang pesan={q.pesan} tutup={q.tutupPesan} />
      <Daftar key={status} q={q} kosong={{ judul: "Tidak ada laporan di sini", teks: "Pilih status lain untuk melihat laporan yang sudah ditangani." }}>
        {(g) => <BarisLaporan key={g.catatan.id} g={g} aksi={q.aksi} />}
      </Daftar>
    </Bagian>
  );
}

/* ---------------- Moderasi catatan ---------------- */

export function ModerasiCatatan() {
  const [status, setStatus] = useState<StatusCatatan | "">("Menunggu");
  const q = useData<CatatanAdmin[]>(`/api/catatan${status ? `?status=${status}` : ""}`);
  return (
    <Bagian
      judul="Daftar catatan"
      senyap
      chips={
        <Chips
          label="Saring status catatan"
          nilai={status}
          ubah={setStatus}
          opsi={[...STATUS_CATATAN.map((s) => ({ v: s, l: s })), { v: "" as const, l: "Semua" }]}
        />
      }
    >
      <PesanMengambang pesan={q.pesan} tutup={q.tutupPesan} />
      <Daftar key={status} q={q} kosong={{ judul: "Tidak ada catatan di sini", teks: "Pilih status lain, atau tunggu kiriman catatan baru." }}>
        {(c) => <BarisCatatan key={c.id} c={c} aksi={q.aksi} />}
      </Daftar>
    </Bagian>
  );
}

/** Simpan form: galat per isian tinggal di form, galat lain dan keberhasilan lewat pesan mengambang. */
async function simpanForm(
  q: { aksi: Aksi; tutupPesan: () => void },
  setGalat: (g: Galat) => void,
  kirim: () => Promise<unknown>,
  ok: string,
) {
  setGalat({});
  q.tutupPesan();
  try {
    await kirim();
  } catch (e) {
    const { galat } = e as { galat?: Galat };
    if (!galat) return q.aksi(() => Promise.reject(e), ok);
    setGalat(galat);
    return false;
  }
  return q.aksi(async () => {}, ok);
}

function PesanForm({ galat }: { galat: Galat }) {
  if (!Object.keys(galat).length) return null;
  return (
    <p role="alert" className="w-full text-xs font-semibold text-danger">
      Periksa isian yang ditandai.
    </p>
  );
}

/* ---------------- Mata kuliah ---------------- */

const masukan =
  "mt-1.5 h-10 w-full rounded-[3px] border border-isian bg-lembar px-3 text-base font-normal outline-none transition-colors focus:border-ink aria-[invalid=true]:border-danger sm:text-sm";

function Isian({ label, name, galat, children }: { label: string; name: string; galat?: string; children: React.ReactNode }) {
  return (
    <div className="text-sm font-semibold">
      <label htmlFor={`f-${name}`}>{label}</label>
      {children}
      {galat && (
        <p id={`g-${name}`} className="mt-1 text-xs font-normal text-danger">
          {galat}
        </p>
      )}
    </div>
  );
}

/** Satu semester: nomornya angka poster di kiri, isinya di kanan. */
function BarisNomor({ nomor, judul, children }: { nomor: number; judul: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0 sm:gap-6">
      <span aria-hidden className="w-9 shrink-0 text-center font-poster text-[40px] leading-none text-lampu-tua sm:w-12 sm:text-[52px]">
        {nomor}
      </span>
      <div className="min-w-0 flex-1">
        {judul}
        {children}
      </div>
    </div>
  );
}

function BarisMatkul({ m, menu, ubah }: { m: MataKuliah; menu: ItemMenu[]; ubah: () => void }) {
  return (
    <BarisAksi
      padat
      sampul={
        // sampul buku kecil, seperti di rak beranda
        <span
          aria-hidden
          className="grid h-[52px] w-10 shrink-0 place-items-center rounded-[2px] text-kertas"
          style={{ background: palet(m.warna).dark }}
        >
          <IkonMatkulIcon ikon={m.ikon} size={20} weight="bold" />
        </span>
      }
      judul={m.nama}
      ket={
        <>
          <p>{[m.kode, m.sks > 0 && `${m.sks} SKS`, m.prodi].filter(Boolean).join(", ")}</p>
          <p className="truncate" title={m.deskripsi}>
            {m.dosen && <span className="text-ink">{m.dosen}. </span>}
            {m.deskripsi}
          </p>
        </>
      }
      kanan={
        <>
          {m.aktif === false && (
            <span className="inline-flex h-7 items-center rounded-[3px] bg-danger-soft px-2.5 text-xs font-semibold text-danger">Nonaktif</span>
          )}
          <button type="button" aria-label={`Ubah ${m.nama}`} onClick={ubah} className={tombolGaris}>
            Ubah
          </button>
        </>
      }
      menu={menu}
    />
  );
}

export function KelolaMatkul() {
  const q = useData<MataKuliah[]>("/api/matkul");
  const { data: semester } = useData<Semester[]>("/api/semester");
  const [form, setForm] = useState<MataKuliah | "baru" | null>(null);
  const [sem, setSem] = useState("semua");
  const [galat, setGalat] = useState<Galat>({});
  const [proses, setProses] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const edit = form && form !== "baru" ? form : null;

  useEffect(() => {
    if (form) formRef.current?.scrollIntoView({ block: "nearest" });
  }, [form]);

  function buka(f: MataKuliah | "baru" | null) {
    setGalat({});
    setForm(f);
  }

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setProses(true);
    const ok = await simpanForm(
      q,
      setGalat,
      () => (edit ? api(`/api/matkul/${edit.slug}`, "PATCH", d) : api("/api/matkul", "POST", d)),
      edit ? `${edit.nama} diperbarui.` : "Mata kuliah ditambahkan.",
    );
    setProses(false);
    if (ok) setForm(null);
  }

  const isian = (name: keyof MataKuliah, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Isian label={label} name={name} galat={galat[name]}>
      <input
        id={`f-${name}`}
        name={name}
        required
        defaultValue={edit?.[name] as string | number | undefined}
        aria-invalid={Boolean(galat[name])}
        aria-describedby={galat[name] ? `g-${name}` : undefined}
        className={masukan}
        {...props}
      />
    </Isian>
  );

  const pilih = (name: "semester" | "warna" | "ikon", label: string, opsi: { v: string | number; l: string }[], awal: string | number) => (
    <Isian label={label} name={name} galat={galat[name]}>
      <select
        id={`f-${name}`}
        name={name}
        required
        defaultValue={awal}
        aria-invalid={Boolean(galat[name])}
        aria-describedby={galat[name] ? `g-${name}` : undefined}
        className={masukan}
      >
        {name === "semester" && (
          <option value="" disabled>
            Pilih semester
          </option>
        )}
        {opsi.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
    </Isian>
  );

  const tampil = (semester ?? []).filter((s) => sem === "semua" || String(s.nomor) === sem);

  return (
    <Bagian
      judul="Mata kuliah per semester"
      senyap
      aksi={
        <button type="button" onClick={() => buka(form === "baru" ? null : "baru")} aria-expanded={form === "baru"} className={tombolGaris}>
          <Plus size={14} weight="bold" aria-hidden /> Tambah
        </button>
      }
      chips={
        <Chips
          label="Saring semester"
          nilai={sem}
          ubah={setSem}
          opsi={[{ v: "semua", l: "Semua" }, ...(semester ?? []).map((s) => ({ v: String(s.nomor), l: s.nama }))]}
        />
      }
    >
      <PesanMengambang pesan={q.pesan} tutup={q.tutupPesan} />

      {form && (
        <form
          ref={formRef}
          key={edit?.slug ?? "baru"}
          onSubmit={simpan}
          noValidate
          className="mb-6 grid scroll-mt-4 gap-4 rounded-[3px] bg-canvas p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <h3 className="font-serif text-lg font-bold tracking-tight sm:col-span-2 lg:col-span-4">{edit ? `Ubah ${edit.nama}` : "Mata kuliah baru"}</h3>
          {isian("kode", "Kode", { placeholder: "SIF3251301 atau TI407" })}
          <div className="lg:col-span-2">{isian("nama", "Nama")}</div>
          {pilih("semester", "Semester", (semester ?? []).map((s) => ({ v: s.nomor, l: s.nama })), edit?.semester ?? (sem !== "semua" ? sem : ""))}
          {isian("sks", "SKS (0 = belum tahu)", { type: "number", min: 0, max: 8, inputMode: "numeric" })}
          {isian("dosen", "Dosen")}
          {isian("prodi", "Prodi")}
          <div className="grid grid-cols-2 gap-4">
            {pilih("warna", "Warna", WARNA.map((w) => ({ v: w, l: w })), edit?.warna ?? WARNA[0])}
            {pilih("ikon", "Ikon", IKON.map((i) => ({ v: i, l: i })), edit?.ikon ?? IKON[0])}
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Isian label="Deskripsi" name="deskripsi" galat={galat.deskripsi}>
              <textarea
                id="f-deskripsi"
                name="deskripsi"
                required
                rows={2}
                defaultValue={edit?.deskripsi}
                aria-invalid={Boolean(galat.deskripsi)}
                aria-describedby={galat.deskripsi ? "g-deskripsi" : undefined}
                className={`${masukan} h-auto py-2 leading-relaxed`}
              />
            </Isian>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
            <PesanForm galat={galat} />
            <button type="submit" disabled={proses} className={tombolInk}>
              {proses ? "Menyimpan…" : edit ? "Simpan perubahan" : "Tambah mata kuliah"}
            </button>
            <button type="button" onClick={() => buka(null)} className={tombolGaris}>
              Batal
            </button>
          </div>
        </form>
      )}

      {q.gagal && !q.data ? (
        <GagalMuat pesan={q.gagal} muat={q.muat} />
      ) : !q.data || !semester ? (
        <Memuat />
      ) : (
        tampil.map((s) => {
          const isi = q.data!.filter((m) => m.semester === s.nomor);
          return (
            <BarisNomor
              key={s.nomor}
              nomor={s.nomor}
              judul={
                <h3 className="mb-4 flex flex-wrap items-baseline gap-x-3 font-serif text-xl leading-tight font-bold tracking-tight">
                  {s.nama} <span className="font-sans text-[13px] font-normal tracking-normal text-ink-soft">{isi.length} mata kuliah</span>
                </h3>
              }
            >
              {isi.length ? (
                <ul className="grid gap-x-8 xl:grid-cols-2">
                  {isi.map((m) => (
                    <BarisMatkul
                      key={m.slug}
                      m={m}
                      ubah={() => buka(m)}
                      menu={[
                        {
                          label: m.aktif === false ? "Aktifkan" : "Nonaktifkan",
                          jalankan: () =>
                            q.aksi(
                              () => api(`/api/matkul/${m.slug}`, "PATCH", { aktif: m.aktif === false }),
                              `${m.nama} ${m.aktif === false ? "diaktifkan" : "dinonaktifkan"}.`,
                            ),
                        },
                        {
                          label: "Hapus",
                          bahaya: true,
                          konfirmasi: `Hapus mata kuliah ${m.nama}?`,
                          jalankan: () => q.aksi(() => api(`/api/matkul/${m.slug}`, "DELETE"), `${m.nama} dihapus.`),
                        },
                      ]}
                    />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-soft">Belum ada mata kuliah.</p>
              )}
            </BarisNomor>
          );
        })
      )}
    </Bagian>
  );
}

/* ---------------- Semester ---------------- */

export function KelolaSemester() {
  const q = useData<Semester[]>("/api/semester");
  const [tambah, setTambah] = useState(false);
  const [galat, setGalat] = useState<Galat>({});

  const isian = (name: "nomor" | "nama", label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <Isian label={label} name={`s-${name}`} galat={galat[name]}>
      <input
        id={`f-s-${name}`}
        name={name}
        required
        aria-invalid={Boolean(galat[name])}
        aria-describedby={galat[name] ? `g-s-${name}` : undefined}
        className={masukan}
        {...props}
      />
    </Isian>
  );

  return (
    <Bagian
      judul="Daftar semester"
      senyap
      aksi={
        <button
          type="button"
          onClick={() => {
            setGalat({});
            setTambah((v) => !v);
          }}
          aria-expanded={tambah}
          className={tombolGaris}
        >
          <Plus size={14} weight="bold" aria-hidden /> Tambah
        </button>
      }
    >
      <PesanMengambang pesan={q.pesan} tutup={q.tutupPesan} />

      {tambah && (
        <form
          className="mb-5 flex flex-wrap items-start gap-3 rounded-[3px] bg-canvas p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            const ok = await simpanForm(q, setGalat, () => api("/api/semester", "POST", d), "Semester ditambahkan.");
            if (ok) setTambah(false);
          }}
        >
          <div className="w-24">{isian("nomor", "Nomor", { type: "number", min: 1, max: 14, inputMode: "numeric" })}</div>
          <div className="min-w-44 flex-1">{isian("nama", "Nama", { placeholder: "mis. Semester 9" })}</div>
          <button type="submit" className={`${tombolInk} mt-[26px] sm:h-10`}>
            Simpan
          </button>
          <PesanForm galat={galat} />
        </form>
      )}

      {q.gagal && !q.data ? (
        <GagalMuat pesan={q.gagal} muat={q.muat} />
      ) : !q.data ? (
        <Memuat />
      ) : (
        q.data.map((s) => <BarisSemester key={s.nomor} s={s} q={q} />)
      )}
    </Bagian>
  );
}

function BarisSemester({ s, q }: { s: Semester; q: { aksi: Aksi; tutupPesan: () => void } }) {
  const [galat, setGalat] = useState<Galat>({});
  const galatId = useId();
  return (
    <BarisNomor nomor={s.nomor} judul={<h3 className="sr-only">{s.nama}</h3>}>
      <form
        className="flex min-h-10 flex-wrap items-center gap-2 sm:min-h-[52px]"
        onSubmit={(e) => {
          e.preventDefault();
          const nama = new FormData(e.currentTarget).get("nama");
          simpanForm(q, setGalat, () => api(`/api/semester/${s.nomor}`, "PATCH", { nama }), `Nama semester ${s.nomor} disimpan.`);
        }}
      >
        <input
          name="nama"
          defaultValue={s.nama}
          aria-label={`Nama semester ${s.nomor}`}
          aria-invalid={Boolean(galat.nama)}
          aria-describedby={galat.nama ? galatId : undefined}
          className="h-10 w-full rounded-[3px] border border-isian bg-lembar px-3 text-base outline-none transition-colors focus:border-ink aria-[invalid=true]:border-danger sm:w-64 sm:text-sm"
        />
        <span className="text-[13px] text-ink-soft sm:ml-2">
          {s.jumlahMatkul} mata kuliah
        </span>
        <span className="ml-auto flex gap-2">
          <button type="submit" className={tombolGaris}>
            Simpan
          </button>
          <button
            type="button"
            disabled={s.jumlahMatkul > 0}
            title={s.jumlahMatkul > 0 ? "Pindahkan atau hapus mata kuliahnya dulu" : undefined}
            onClick={() => confirm(`Hapus ${s.nama}?`) && q.aksi(() => api(`/api/semester/${s.nomor}`, "DELETE"), `${s.nama} dihapus.`)}
            className={tombolHapus}
          >
            Hapus
          </button>
        </span>
        <PesanForm galat={galat} />
        {galat.nama && (
          <p id={galatId} className="w-full text-xs text-danger">
            {galat.nama}
          </p>
        )}
      </form>
    </BarisNomor>
  );
}

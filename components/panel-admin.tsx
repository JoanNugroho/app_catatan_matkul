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
  NoteBlank,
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
import { Logo } from "./navbar";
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

/* ---------------- warna ---------------- */

const tint = (w: Warna, persen: number) => `color-mix(in oklab, ${palet(w).base} ${persen}%, #fffaf0)`;
const teksPastel = (w: Warna) => `color-mix(in oklab, ${palet(w).dark} 55%, #1c1c1e)`;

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

const tombolIkon = "grid size-9 place-items-center rounded-[3px] text-kertas-soft transition-colors hover:bg-kertas/10 hover:text-kertas";

export function MemuatShell() {
  return (
    <div className="min-h-screen bg-malam p-3" role="status">
      <span className="sr-only">Memuat dashboard…</span>
      <div className="h-[calc(100vh-24px)] animate-pulse rounded-[4px] bg-lembar/10 lg:ml-[260px]" />
    </div>
  );
}

/** Kerangka dashboard: sidebar malam + panel kertas, terpisah dari navbar/footer situs. */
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
    <div className="min-h-screen bg-malam lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="flex text-kertas flex-col px-4 pt-4 pb-3 lg:sticky lg:top-0 lg:h-screen lg:px-5 lg:pt-7 lg:pb-6">
        <div className="flex items-center justify-between px-1">
          <Logo terang />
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

        <p className="mt-7 hidden px-3 text-xs font-medium text-kertas-soft/80 lg:block">Menu utama</p>
        <nav aria-label="Dashboard" className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:mt-3 lg:px-0">
          <ul className="flex gap-1 lg:flex-col">
            {MENU.map((m) => {
              const aktif = m.href === "/admin" ? pathname === m.href : pathname.startsWith(m.href);
              const n = "hitung" in m ? jumlah[m.hitung] : 0;
              return (
                <li key={m.href} className="shrink-0">
                  <Link
                    href={m.href}
                    aria-current={aktif ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-[3px] px-3.5 py-2.5 text-sm whitespace-nowrap transition-[background-color,box-shadow] duration-200 ${
                      aktif ? "bg-kertas font-semibold text-malam" : "hover:bg-kertas/10"
                    }`}
                  >
                    <m.Icon size={18} aria-hidden weight={aktif ? "fill" : "regular"} />
                    {m.label}
                    {n > 0 && (
                      <span className="relative ml-auto grid h-5 min-w-5 place-items-center rounded-[3px] bg-lampu px-1.5 text-[11px] font-bold text-malam tabular-nums">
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
          <p className="px-3 text-xs font-medium text-kertas-soft/80">Situs</p>
          <Link
            href="/"
            className="mt-2 flex items-center gap-3 rounded-[3px] px-3.5 py-2.5 text-sm transition-colors hover:bg-kertas/10"
          >
            <ArrowSquareOut size={18} aria-hidden /> Lihat situs
          </Link>
          <p className="mt-7 px-3 text-xs font-medium text-kertas-soft/80">Akun</p>
          <div className="mt-3 flex items-center gap-3 px-2">
            <Avatar nama={nama} warna="violet" size="sm" />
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
      <main tabIndex={-1} className="min-w-0 outline-none! has-[[data-pesan]]:pb-28 lg:py-3 lg:pr-3">
        <div className="min-h-[calc(100vh-24px)] rounded-t-[4px] bg-lembar shadow-[0_18px_50px_-30px_rgb(0_0_0/.6)] lg:rounded-[4px]">
          {children}
        </div>
        <PesanMengambang pesan={gagalKeluar} tutup={tutupGagalKeluar} />
      </main>
    </div>
  );
}

/** `judul` = halaman yang sedang dibuka. Halaman di bawah sebuah menu ikut menampilkan tautan ke menu itu. */
export function RemahAdmin({ judul }: { judul: string }) {
  const pathname = usePathname();
  const menu = MENU.findLast((m) => pathname.startsWith(m.href)) ?? MENU[0];
  const induk = [{ href: "/admin", label: "Admin" }, ...(pathname === menu.href ? [] : [menu])];
  return (
    <div className="p-3">
      <nav aria-label="Breadcrumb" className="flex h-12 items-center rounded-2xl border border-line px-4">
        <ol className="flex min-w-0 items-center gap-2 text-sm">
          {induk.map((m) => (
            <Fragment key={m.href}>
              <li className="shrink-0">
                <Link href={m.href} className="text-ink-soft transition-colors hover:text-ink">
                  {m.label}
                </Link>
              </li>
              <li aria-hidden className="shrink-0 text-ink-soft">
                <CaretRight size={12} />
              </li>
            </Fragment>
          ))}
          <li aria-current="page" className="flex min-w-0 items-center gap-1.5 font-medium text-ink">
            <menu.Icon size={16} aria-hidden className="shrink-0" />
            <span className="truncate">{judul}</span>
          </li>
        </ol>
      </nav>
    </div>
  );
}

export function HalamanAdmin({ judul, sub, children }: { judul: string; sub: string; children: React.ReactNode }) {
  return (
    <>
      <RemahAdmin judul={judul} />
      <header className="border-b border-line px-6 pt-6 pb-7 sm:px-10">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight text-balance">{judul}</h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-ink-soft">{sub}</p>
      </header>
      {children}
    </>
  );
}

export function Bagian({
  judul,
  aksi,
  chips,
  children,
}: {
  judul: string;
  aksi?: React.ReactNode;
  chips?: React.ReactNode;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="border-b border-line last:border-b-0">
      <div className="flex min-h-[68px] items-center justify-between gap-3 px-6 py-3 sm:px-10">
        <h2 id={id} className="text-[22px] font-bold tracking-tight">
          {judul}
        </h2>
        {aksi}
      </div>
      {chips && <div className="border-t border-line py-3">{chips}</div>}
      <div className="border-t border-line px-6 py-5 sm:px-10">{children}</div>
    </section>
  );
}

const tombolKepala =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[3px] border border-line bg-lembar px-3.5 text-xs font-semibold text-ink transition-colors hover:border-ink aria-expanded:border-ink";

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
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] sm:px-10">
      {opsi.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={nilai === o.v}
          onClick={() => ubah(o.v)}
          className={`h-9 shrink-0 rounded-[3px] px-5 text-xs font-semibold whitespace-nowrap transition-colors duration-200 ${
            nilai === o.v ? "bg-ink text-white shadow-[0_6px_14px_-6px_rgba(0,0,0,.55)]" : "bg-chip text-ink-soft hover:bg-[#e8e8ec] hover:text-ink"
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
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" role="status">
      <span className="sr-only">Memuat…</span>
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-[178px] animate-pulse rounded-[4px] bg-chip" />
      ))}
    </div>
  );
}

const PER_HALAMAN = 20;

/** Memuat / gagal / kosong / isi untuk daftar kartu. `batas` = cuplikan tanpa paginasi. */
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
  if (!q.data.length) return <EmptyState judul={kosong.judul} teks={kosong.teks} />;
  const awal = batas ? 0 : (halaman - 1) * PER_HALAMAN;
  return (
    <DaftarBerhalaman halaman={halaman} total={batas ? 1 : total} onPilih={setHalaman} className="scroll-mt-4">
      <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {q.data.slice(awal, awal + (batas ?? PER_HALAMAN)).map(children)}
      </div>
    </DaftarBerhalaman>
  );
}

/* ---------------- kartu pastel ---------------- */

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

function KartuPastel({
  warna,
  label,
  judul,
  sub,
  ikon,
  isiJudul,
  isiSub,
  kaki,
  menu,
  children,
}: {
  warna: Warna;
  label: string;
  judul: string;
  sub: string;
  ikon: React.ReactNode;
  isiJudul: string;
  isiSub: string;
  kaki: React.ReactNode;
  menu: ItemMenu[];
  children?: React.ReactNode;
}) {
  const [buka, setBuka] = useState(false);
  const [minta, setMinta] = useState<ItemMenu | null>(null);
  const menuId = useId();
  const pemicu = useRef<HTMLButtonElement>(null);

  function tutup() {
    setBuka(false);
    setMinta(null);
    pemicu.current?.focus();
  }

  return (
    <article
      onKeyDown={(e) => e.key === "Escape" && buka && tutup()}
      className="flex flex-col overflow-hidden rounded-[4px]"
      style={{ background: tint(warna, 30) }}
    >
      <header className="flex items-center gap-3 px-3 pt-3 pb-2.5">
        <span className="grid h-10 min-w-10 shrink-0 place-items-center rounded-xl bg-lembar px-2 text-xs font-bold text-ink tabular-nums shadow-kertas">
          {label}
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-ink">{judul}</h3>
          <p className="truncate text-xs" style={{ color: teksPastel(warna) }}>
            {sub}
          </p>
        </div>
      </header>
      <div className="mx-2.5 mb-2.5 flex gap-3 rounded-2xl bg-lembar p-3">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-lg"
          style={{ background: tint(warna, 16), color: palet(warna).dark }}
        >
          {ikon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[13px] leading-snug font-semibold text-ink [overflow-wrap:anywhere]">{isiJudul}</p>
          <p className="mt-0.5 truncate text-xs text-ink-soft">{isiSub}</p>
          {children}
        </div>
      </div>
      <div className="mt-auto px-2.5 pt-2 pb-2.5" style={{ background: tint(warna, 40) }}>
        <div className="flex items-center gap-1.5">
          {kaki}
          <button
            ref={pemicu}
            type="button"
            aria-label={`Aksi untuk ${isiJudul}`}
            aria-expanded={buka}
            aria-controls={menuId}
            onClick={() => {
              setBuka((v) => !v);
              setMinta(null);
            }}
            className="ml-auto grid size-8 place-items-center rounded-[3px] text-ink transition-colors hover:bg-lembar/70 aria-expanded:bg-lembar"
          >
            <DotsThree size={20} weight="bold" aria-hidden />
          </button>
        </div>
        {buka && minta && (
          <form
            id={menuId}
            className="mt-2 rounded-2xl bg-lembar p-3"
            onSubmit={(e) => {
              e.preventDefault();
              const alasan = String(new FormData(e.currentTarget).get("alasan")).trim();
              tutup();
              minta.jalankan(alasan);
            }}
          >
            <label htmlFor={`${menuId}-alasan`} className="text-xs font-semibold text-ink">
              Alasan <span className="font-normal text-ink-soft">(dikirim ke kontributor)</span>
            </label>
            <textarea
              id={`${menuId}-alasan`}
              name="alasan"
              required
              autoFocus
              rows={2}
              maxLength={300}
              onInput={wajibBeralasan}
              className="mt-1.5 w-full rounded-xl border border-isian bg-lembar px-3 py-2 text-xs outline-none focus:border-ink"
            />
            <div className="mt-2 flex gap-1.5">
              <button
                type="submit"
                className={`h-8 rounded-[3px] px-3 text-xs font-semibold text-white ${minta.bahaya ? "bg-danger" : "bg-ink"}`}
              >
                {minta.label}
              </button>
              <button
                type="button"
                onClick={tutup}
                className="h-8 rounded-[3px] border border-line px-3 text-xs font-semibold text-ink"
              >
                Batal
              </button>
            </div>
          </form>
        )}
        {buka && !minta && (
          <div id={menuId} className="mt-2 flex flex-wrap gap-1.5">
            {menu.map((m) => (
              <button
                key={m.label}
                type="button"
                disabled={m.nonaktif}
                onClick={() => {
                  if (m.konfirmasi && !confirm(m.konfirmasi)) return;
                  if (m.butuhAlasan) return setMinta(m);
                  tutup();
                  m.jalankan("");
                }}
                className={`h-8 rounded-[3px] bg-lembar px-3 text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45 ${
                  m.bahaya ? "text-danger hover:bg-danger hover:text-white" : "text-ink hover:bg-ink hover:text-white"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </article>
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
    <span className="inline-flex h-7 items-center gap-1 rounded-[3px] bg-lembar px-2.5 text-[11px] font-semibold whitespace-nowrap text-ink">
      <Icon size={14} weight="fill" aria-hidden className={n === "ok" ? "text-ok" : n === "wait" ? "text-wait" : "text-danger"} />
      {awalan}
      {status}
    </span>
  );
}

function TautanCatatan({ id, judul, label }: { id: string; judul: string; label: string }) {
  return (
    <Link
      href={`/admin/catatan/${id}`}
      aria-label={`${label} ${judul}`}
      className="grid h-7 place-items-center rounded-[3px] bg-ink px-3 text-[11px] font-semibold text-white transition-colors hover:bg-lampu hover:text-malam"
    >
      {label}
    </Link>
  );
}

function KartuLaporan({ g, aksi }: { g: GrupLaporan; aksi: Aksi }) {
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
    <KartuPastel
      warna={WARNA_KATEGORI[laporan[0].kategori]}
      label={String(laporan.length)}
      judul={`${laporan.length} laporan`}
      sub={`Sejak ${tanggal(laporan[0].dibuat)}`}
      ikon={<NoteBlank size={18} weight="bold" aria-hidden />}
      isiJudul={catatan.judul}
      isiSub={terbuka ? `${terbuka} belum ditangani` : "Sudah ditangani"}
      kaki={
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
        <p className="mt-2 text-xs leading-relaxed text-ink">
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
        className="mt-2 max-h-48 overflow-y-auto border-t border-line pt-2 focus-visible:-outline-offset-2!"
      >
        <ul className="space-y-2 text-xs leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
          {laporan.map((l) => (
            <li key={l.id}>
              <span className="font-semibold text-ink">{LABEL_KATEGORI[l.kategori]}</span> · {l.pelapor.nama} · {l.status}
              {l.keterangan && <span className="block">“{l.keterangan}”</span>}
            </li>
          ))}
        </ul>
      </div>
    </KartuPastel>
  );
}

/** `diperbarui` ikut dikirim supaya keputusan tidak jatuh ke versi yang belum dilihat admin (AB-02). */
export const moderasi = (c: { id: string; diperbarui: string }, aksi: (typeof AKSI_MODERASI)[number], alasan = "") =>
  api(`/api/catatan/${c.id}/moderasi`, "POST", { aksi, alasan, versi: c.diperbarui }).catch((e) => {
    if (e.status === 409) window.dispatchEvent(new Event(UBAH)); // datanya basi: tampilkan yang terbaru
    throw e;
  });

function KartuCatatan({ c, aksi }: { c: CatatanAdmin; aksi: Aksi }) {
  const ubah = (a: (typeof AKSI_MODERASI)[number], ok: string) => (alasan: string) => aksi(() => moderasi(c, a, alasan), ok);
  return (
    <KartuPastel
      warna={c.matkul.warna}
      label={`P${c.pertemuan}`}
      judul={c.matkul.nama}
      sub={c.penulis.nama}
      ikon={<IkonMatkulIcon ikon={c.matkul.ikon} size={18} weight="bold" />}
      isiJudul={c.judul}
      isiSub={`Pertemuan ${c.pertemuan}`}
      kaki={
        <>
          <PilStatus status={c.status} />
          <TautanCatatan id={c.id} judul={c.judul} label={c.status === "Menunggu" ? "Tinjau" : "Lihat"} />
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
  const n = (d: unknown[] | null) => (d ? ` (${d.length})` : "");
  return (
    <>
      <Bagian
        judul={`Catatan yang dilaporkan${n(lap.data)}`}
        aksi={
          <Link href="/admin/laporan" className={tombolKepala}>
            Semua laporan <CaretRight size={12} aria-hidden />
          </Link>
        }
      >
        <Daftar q={lap} batas={3} kosong={{ judul: "Tidak ada laporan terbuka", teks: "Laporan dari tombol “Laporkan catatan” di halaman catatan muncul di sini." }}>
          {(g) => <KartuLaporan key={g.catatan.id} g={g} aksi={lap.aksi} />}
        </Daftar>
      </Bagian>
      <Bagian
        judul={`Menunggu tinjauan${n(cat.data)}`}
        aksi={
          <Link href="/admin/catatan" className={tombolKepala}>
            Semua catatan <CaretRight size={12} aria-hidden />
          </Link>
        }
      >
        <Daftar q={cat} batas={3} kosong={{ judul: "Semua catatan sudah ditinjau", teks: "Catatan baru dari halaman Kirim Catatan akan menunggu di sini." }}>
          {(c) => <KartuCatatan key={c.id} c={c} aksi={lap.aksi} />}
        </Daftar>
      </Bagian>
      <PesanMengambang pesan={lap.pesan} tutup={lap.tutupPesan} />
    </>
  );
}

/* ---------------- Laporan ---------------- */

export function ModerasiLaporan() {
  const [status, setStatus] = useState<StatusLaporan | "">("Terbuka");
  const q = useData<GrupLaporan[]>(`/api/laporan${status ? `?status=${status}` : ""}`);
  return (
    <Bagian
      judul="Daftar laporan"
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
        {(g) => <KartuLaporan key={g.catatan.id} g={g} aksi={q.aksi} />}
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
        {(c) => <KartuCatatan key={c.id} c={c} aksi={q.aksi} />}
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
  "mt-1.5 h-10 w-full rounded-xl border border-isian bg-lembar px-3 text-sm font-normal outline-none transition-colors focus:border-ink aria-[invalid=true]:border-danger";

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

function Baris({ nomor, label, children }: { nomor: number; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0">
      <span className="w-6 shrink-0 text-center text-sm font-medium text-ink-soft tabular-nums" aria-hidden>
        {nomor}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="sr-only">{label}</h3>
        {children}
      </div>
    </div>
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
      aksi={
        <button type="button" onClick={() => buka(form === "baru" ? null : "baru")} aria-expanded={form === "baru"} className={tombolKepala}>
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
          className="mb-6 grid scroll-mt-4 gap-4 rounded-[4px] border border-line bg-[#f9efdd] p-5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <h3 className="text-base font-semibold sm:col-span-2 lg:col-span-4">{edit ? `Ubah ${edit.nama}` : "Mata kuliah baru"}</h3>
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
            <button type="submit" disabled={proses} className="h-10 rounded-[3px] bg-ink px-5 text-sm font-semibold text-white transition-colors hover:bg-lampu hover:text-malam disabled:opacity-60">
              {proses ? "Menyimpan…" : edit ? "Simpan perubahan" : "Tambah mata kuliah"}
            </button>
            <button type="button" onClick={() => buka(null)} className="h-10 rounded-[3px] border border-line bg-lembar px-5 text-sm font-semibold transition-colors hover:border-ink">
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
            <Baris key={s.nomor} nomor={s.nomor} label={s.nama}>
              {isi.length ? (
                <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {isi.map((m) => (
                    <KartuPastel
                      key={m.slug}
                      warna={m.warna}
                      label={m.kode.replace(/^\D+/, "")}
                      judul={m.nama}
                      sub={m.sks > 0 ? `${m.kode} · ${m.sks} SKS` : m.kode}
                      ikon={<IkonMatkulIcon ikon={m.ikon} size={18} weight="bold" />}
                      isiJudul={m.dosen}
                      isiSub={m.deskripsi}
                      kaki={
                        <span className="inline-flex h-7 items-center rounded-[3px] bg-lembar px-2.5 text-[11px] font-semibold text-ink">
                          {m.aktif === false ? "Nonaktif" : m.prodi}
                        </span>
                      }
                      menu={[
                        { label: "Ubah", jalankan: () => buka(m) },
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
                </div>
              ) : (
                <p className="text-sm text-ink-soft">Belum ada mata kuliah.</p>
              )}
            </Baris>
          );
        })
      )}
    </Bagian>
  );
}

/* ---------------- Semester ---------------- */

const kecil = "h-9 rounded-[3px] px-4 text-xs font-semibold transition-colors";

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
      aksi={
        <button
          type="button"
          onClick={() => {
            setGalat({});
            setTambah((v) => !v);
          }}
          aria-expanded={tambah}
          className={tombolKepala}
        >
          <Plus size={14} weight="bold" aria-hidden /> Tambah
        </button>
      }
    >
      <PesanMengambang pesan={q.pesan} tutup={q.tutupPesan} />

      {tambah && (
        <form
          className="mb-5 flex flex-wrap items-start gap-3 rounded-[4px] border border-line bg-[#f9efdd] p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            const ok = await simpanForm(q, setGalat, () => api("/api/semester", "POST", d), "Semester ditambahkan.");
            if (ok) setTambah(false);
          }}
        >
          <div className="w-24">{isian("nomor", "Nomor", { type: "number", min: 1, max: 14, inputMode: "numeric" })}</div>
          <div className="min-w-44 flex-1">{isian("nama", "Nama", { placeholder: "mis. Semester 9" })}</div>
          <button type="submit" className={`${kecil} mt-[26px] h-10 bg-ink px-5 text-white hover:bg-lampu hover:text-malam`}>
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
    <Baris nomor={s.nomor} label={s.nama}>
      <form
        className="flex flex-wrap items-center gap-2"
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
          className="h-9 w-full max-w-60 rounded-[3px] border border-isian bg-lembar px-4 text-sm outline-none transition-colors focus:border-ink aria-[invalid=true]:border-danger sm:w-60"
        />
        <span className="inline-flex h-7 items-center rounded-[3px] bg-chip px-2.5 text-[11px] font-semibold text-ink-soft">
          {s.jumlahMatkul} mata kuliah
        </span>
        <span className="ml-auto flex gap-1">
          <button type="submit" className={`${kecil} border border-line hover:border-ink`}>
            Simpan
          </button>
          <button
            type="button"
            disabled={s.jumlahMatkul > 0}
            title={s.jumlahMatkul > 0 ? "Pindahkan atau hapus mata kuliahnya dulu" : undefined}
            onClick={() => confirm(`Hapus ${s.nama}?`) && q.aksi(() => api(`/api/semester/${s.nomor}`, "DELETE"), `${s.nama} dihapus.`)}
            className={`${kecil} text-danger hover:bg-danger-soft disabled:pointer-events-none disabled:opacity-40`}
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
    </Baris>
  );
}

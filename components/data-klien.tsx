"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle, WarningCircle, X } from "@phosphor-icons/react/dist/ssr";

/** Ambil dan ubah data lewat API dari Client Component. Dipakai panel admin dan halaman akun. */

export type Galat = Record<string, string>;
export type Pesan = { teks: string; galat: boolean } | null;
export type Aksi = (fn: () => Promise<unknown>, ok: string) => Promise<boolean>;

/** Semua daftar yang sedang tampil memuat ulang saat event ini dikirim (setelah aksi apa pun). */
export const UBAH = "admin:ubah";

/** Data akun sendiri berubah (nama, foto, notifikasi dibaca): navbar mengambil ulang. */
export const AKUN_UBAH = "akun:ubah";

/** API menjawab 401/403: panel admin mengecek ulang peran di server. */
export const DITOLAK = "akses:ditolak";

/** fetch JSON; Error membawa pesan API plus `galat` per field bila ada. */
export async function api(url: string, method = "GET", body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error("Koneksi terputus. Periksa internetmu, lalu coba lagi.");
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) window.dispatchEvent(new Event(DITOLAK));
    const galat: Galat | undefined = data?.galat;
    const teks = galat
      ? "Periksa isian yang ditandai."
      : res.status === 401
        ? "Sesimu sudah berakhir. Masuk lagi di tab baru, lalu coba lagi."
        : (data?.pesan ?? `Gagal (${res.status}). Coba lagi.`);
    throw Object.assign(new Error(teks), { galat, status: res.status });
  }
  return data;
}

/** Keluar, lalu muat penuh "/" supaya halaman akun ini yang masih disimpan cacheComponents ikut hilang. */
export async function keluarAkun() {
  await api("/api/auth/keluar", "POST");
  // kalau unggahan yang berjalan membuat pengguna memilih tetap di halaman, navbar sudah menampilkan tamu
  window.dispatchEvent(new Event(AKUN_UBAH));
  // sengaja bukan router.push: hanya muat penuh yang membuang halaman tersimpan
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  location.assign("/");
}

export function useData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [gagal, setGagal] = useState("");
  const [pesan, setPesan] = useState<Pesan>(null);
  // jawaban yang datang terlambat (mis. kata kunci sebelumnya) tidak menimpa yang terbaru
  const permintaan = useRef(0);
  const muat = useCallback(() => {
    const nomor = ++permintaan.current;
    const terbaru = () => nomor === permintaan.current;
    return api(url).then(
      (d) => {
        if (!terbaru()) return;
        setData(d);
        setGagal("");
      },
      (e: Error) => {
        if (terbaru()) setGagal(e.message);
      },
    );
  }, [url]);
  useEffect(() => {
    muat();
    window.addEventListener(UBAH, muat);
    return () => window.removeEventListener(UBAH, muat);
  }, [muat]);
  const aksi: Aksi = async (fn, ok) => {
    setPesan(null);
    try {
      await fn();
      window.dispatchEvent(new Event(UBAH));
      setPesan({ teks: ok, galat: false });
      return true;
    } catch (e) {
      setPesan({ teks: (e as Error).message, galat: true });
      return false;
    }
  };
  const tutupPesan = useCallback(() => setPesan(null), []);
  return { data, gagal, pesan, tutupPesan, aksi, muat };
}

export function KotakPesan({ pesan }: { pesan: Pesan }) {
  if (!pesan) return null;
  const Icon = pesan.galat ? WarningCircle : CheckCircle;
  return (
    <p
      role={pesan.galat ? "alert" : "status"}
      className={`mb-5 flex items-start gap-2 rounded-2xl px-4 py-3 text-sm ${pesan.galat ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"}`}
    >
      <Icon size={18} weight="fill" aria-hidden className="mt-px shrink-0" />
      {pesan.teks}
    </p>
  );
}

/** Hanya satu pesan mengambang sekaligus: yang baru muncul menutup yang lain. */
const PESAN_TAMPIL = "pesan:tampil";

/**
 * Hasil aksi di panel admin: menempel di bawah layar supaya terlihat di posisi gulir mana pun.
 * Pesan sukses hilang sendiri, pesan galat tetap sampai ditutup.
 */
export function PesanMengambang({ pesan, tutup }: { pesan: Pesan; tutup: () => void }) {
  const [disorot, setDisorot] = useState(false);
  const [difokus, setDifokus] = useState(false);
  // kotak yang ditutup tidak sempat mengirim pointerleave/blur
  if (!pesan && (disorot || difokus)) {
    setDisorot(false);
    setDifokus(false);
  }
  const tahan = disorot || difokus;
  // yang difokus sebelum tombol tutup; dikembalikan supaya fokus tidak jatuh ke body
  const asal = useRef<HTMLElement | null>(null);

  function tutupSendiri(e: React.MouseEvent) {
    const tujuan = asal.current?.isConnected ? asal.current : e.currentTarget.closest("main");
    tujuan?.focus({ preventScroll: true });
    tutup();
  }

  // halaman yang disimpan cacheComponents tidak memunculkan lagi pesan lama saat dibuka kembali
  useEffect(() => tutup, [tutup]);

  useEffect(() => {
    if (!pesan) return;
    window.dispatchEvent(new CustomEvent(PESAN_TAMPIL, { detail: tutup }));
    const diganti = (e: Event) => (e as CustomEvent).detail !== tutup && tutup();
    window.addEventListener(PESAN_TAMPIL, diganti);
    return () => window.removeEventListener(PESAN_TAMPIL, diganti);
  }, [pesan, tutup]);

  useEffect(() => {
    if (!pesan || pesan.galat || tahan) return;
    const jeda = setTimeout(tutup, 6000);
    return () => clearTimeout(jeda);
  }, [pesan, tahan, tutup]);

  const Icon = pesan?.galat ? WarningCircle : CheckCircle;
  // daerah siaran selalu ada supaya isinya dibacakan; yang kosong dikeluarkan dari tata letak
  const siaran = "min-w-0 flex-1 [overflow-wrap:anywhere] empty:absolute";
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex justify-center lg:left-[272px]">
      <div
        data-pesan={pesan ? "" : undefined}
        onPointerEnter={() => setDisorot(true)}
        onPointerLeave={() => setDisorot(false)}
        onFocus={(e) => {
          asal.current = e.relatedTarget as HTMLElement | null;
          setDifokus(true);
        }}
        onBlur={() => setDifokus(false)}
        className={
          pesan
            ? `pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-2xl py-2 pr-2 pl-4 text-sm shadow-lg ${pesan.galat ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"}`
            : undefined
        }
      >
        {pesan && <Icon size={18} weight="fill" aria-hidden className="mt-1.5 shrink-0" />}
        <div role="status" className={siaran}>
          {pesan && !pesan.galat && <p className="py-1.5">{pesan.teks}</p>}
        </div>
        <div role="alert" className={siaran}>
          {pesan?.galat && <p className="py-1.5">{pesan.teks}</p>}
        </div>
        {pesan && (
          <button
            type="button"
            onClick={tutupSendiri}
            aria-label="Tutup pesan"
            className="grid size-8 shrink-0 place-items-center rounded-[3px] hover:bg-lembar/70"
          >
            <X size={16} weight="bold" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export function GagalMuat({ pesan, muat }: { pesan: string; muat: () => unknown }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
      <WarningCircle size={18} weight="fill" aria-hidden />
      Gagal memuat: {pesan}
      <button type="button" onClick={() => muat()} className="ml-auto h-8 rounded-[3px] bg-lembar px-3 text-xs font-semibold text-ink">
        Coba lagi
      </button>
    </div>
  );
}

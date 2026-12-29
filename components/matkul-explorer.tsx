"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react/dist/ssr";
import { urlCari } from "@/lib/cari";
import type { CatatanRingkas, MatkulDenganJumlah } from "@/lib/kueri";
import { palet } from "@/lib/warna";
import { MatkulCard } from "./matkul-card";
import { IkonMatkulIcon } from "./ikon-matkul";
import { EmptyState } from "./empty-state";

/** Bagian dari jawaban /api/catatan/cari yang dipakai di sini. `total` null berarti pencariannya gagal. */
type HasilCari = {
  kunci: string;
  total: number | null;
  data: (Pick<CatatanRingkas, "id" | "judul" | "pertemuan"> & {
    matkul: Pick<MatkulDenganJumlah, "nama" | "warna" | "ikon">;
    penulis: { nama: string };
  })[];
};

export function MatkulExplorer({
  daftar,
  semesterAwal,
}: {
  daftar: MatkulDenganJumlah[];
  /** Dari `?semester=`, mis. tautan di beranda. */
  semesterAwal: number | null;
}) {
  const [q, setQ] = useState("");
  const [sem, setSem] = useState(semesterAwal);
  const [hasil, setHasil] = useState<HasilCari | null>(null);

  // halaman yang disimpan cacheComponents: tautan semester yang sama harus menyaring semester itu lagi
  useLayoutEffect(
    () => () => {
      if (semesterAwal !== null) setSem(semesterAwal);
    },
    [semesterAwal],
  );

  const kata = q.trim().toLowerCase();
  // semester yang ditautkan bisa belum punya matkul; chipnya tetap ada supaya terlihat apa yang disaring
  const semester = useMemo(
    () => [...new Set([...daftar.map((m) => m.semester), ...(semesterAwal === null ? [] : [semesterAwal])])].sort((a, b) => a - b),
    [daftar, semesterAwal],
  );

  const matkul = useMemo(
    () =>
      daftar.filter(
        (m) =>
          (sem === null || m.semester === sem) &&
          (!kata ||
            m.nama.toLowerCase().includes(kata) ||
            m.kode.toLowerCase().includes(kata) ||
            m.deskripsi.toLowerCase().includes(kata)),
      ),
    [daftar, kata, sem],
  );

  // catatan bisa ribuan, jadi dicari di server. status eksplisit: tanpa itu admin mendapat semua status
  const kunci = kata
    ? new URLSearchParams({ q: kata, status: "Disetujui", ...(sem !== null && { semester: String(sem) }) }).toString()
    : "";
  useEffect(() => {
    if (!kunci) return;
    const batal = new AbortController();
    const tunda = window.setTimeout(() => {
      fetch(`/api/catatan/cari?${kunci}`, { signal: batal.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then(({ total, data }) => setHasil({ kunci, total, data }))
        .catch(() => {
          if (!batal.signal.aborted) setHasil({ kunci, total: null, data: [] });
        });
    }, 250);
    return () => {
      clearTimeout(tunda);
      batal.abort();
    };
  }, [kunci]);
  // hasil kata kunci sebelumnya diabaikan selama yang baru masih dicari
  const catatan = hasil?.kunci === kunci ? hasil : null;
  const kosong = matkul.length === 0 && (!kata || catatan?.total === 0);

  const reset = () => {
    setQ("");
    setSem(null);
  };

  return (
    <div>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-md">
          <label htmlFor="cari" className="sr-only">
            Cari mata kuliah atau catatan
          </label>
          <MagnifyingGlass
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted"
            size={18}
          />
          <input
            id="cari"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="mis. normalisasi, kalkulus, TI407"
            className="h-12 w-full rounded-xl border border-isian bg-white pr-10 pl-11 text-sm shadow-[0_1px_2px_rgba(0,0,0,.04)] outline-none placeholder:text-muted focus:border-ink"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted hover:bg-canvas hover:text-ink"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Saring semester"
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0 md:pb-0"
        >
          <Chip aktif={sem === null} onClick={() => setSem(null)}>
            Semua
          </Chip>
          {semester.map((s) => (
            <Chip key={s} aktif={sem === s} onClick={() => setSem(s)}>
              Semester {s}
            </Chip>
          ))}
        </div>
      </div>

      {kata && !kosong && (
        <div className="mt-8">
          <h2 aria-live="polite" className="text-sm font-semibold text-ink-soft">
            {!catatan
              ? "Mencari catatan…"
              : catatan.total === null
                ? "Pencarian catatan gagal. Cek koneksimu, lalu coba kata kuncinya lagi."
                : catatan.total === 0
                  ? `Belum ada catatan yang cocok dengan “${q.trim()}”`
                  : `${catatan.total} catatan cocok dengan “${q.trim()}”${
                      catatan.total > catatan.data.length ? `, ini ${catatan.data.length} yang terbaru` : ""
                    }`}
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-2 empty:hidden md:grid-cols-2">
            {catatan?.data.map((c) => {
              const { matkul: m, penulis: u } = c;
              return (
                <li key={c.id}>
                  <Link
                    href={`/catatan/${c.id}`}
                    className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,.05)] hover:shadow-md"
                  >
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-lg text-white"
                      style={{ background: palet(m.warna).base }}
                    >
                      <IkonMatkulIcon ikon={m.ikon} size={20} weight="fill" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {c.judul}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {m.nama} · P{c.pertemuan} · {u.nama}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {catatan?.total ? (
            <Link
              href={urlCari({ q, semester: sem === null ? "" : String(sem) })}
              className="mt-3 inline-block text-sm font-semibold underline underline-offset-4"
            >
              Buka semua hasil dan saringannya
            </Link>
          ) : null}
        </div>
      )}

      {matkul.length > 0 && (
        <>
          {/* tanpa pencarian judulnya hanya untuk pembaca layar, supaya kartu tidak meloncat dari h1 ke h3 */}
          <h2 className={kata ? "mt-10 text-sm font-semibold text-ink-soft" : "sr-only"}>Mata kuliah</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {matkul.map((m, i) => (
              <MatkulCard
                varian={i}
                key={m.slug}
                matkul={m}
                jumlah={m.jumlahCatatan}
              />
            ))}
          </div>
        </>
      )}

      {kosong && (
        <EmptyState
          className="mt-10"
          judul="Belum ada yang cocok"
          teks="Coba kata kunci lain, atau tampilkan semua semester."
          aksi={
            <button
              type="button"
              onClick={reset}
              className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white"
            >
              Tampilkan semua
            </button>
          }
        />
      )}
    </div>
  );
}

function Chip({
  aktif,
  onClick,
  children,
}: {
  aktif: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors ${
        aktif
          ? "bg-ink text-white"
          : "bg-white text-ink-soft shadow-[0_1px_2px_rgba(0,0,0,.06)] hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

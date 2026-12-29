"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { MagnifyingGlass, X } from "@phosphor-icons/react/dist/ssr";
import { urlCari } from "@/lib/cari";
import type { CatatanRingkas, MatkulDenganJumlah } from "@/lib/kueri";
import { untukKipas } from "@/lib/kipas";
import { labelSks } from "@/lib/format";
import { palet } from "@/lib/warna";
import { MatkulCard } from "./matkul-card";
import { IkonMatkulIcon } from "./ikon-matkul";
import { EmptyState } from "./empty-state";
import { KipasPoster } from "./kipas-poster";
import { PosterMatkul } from "./poster";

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
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-md">
          <label htmlFor="cari" className="sr-only">
            Cari mata kuliah atau catatan
          </label>
          <MagnifyingGlass
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
            size={18}
          />
          <input
            id="cari"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="mis. normalisasi, kalkulus, TI407"
            className="h-12 w-full rounded-[3px] bg-kertas pr-10 pl-11 text-sm text-ink shadow-[4px_4px_0_rgb(0_0_0/.35)] placeholder:text-ink-soft [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-3 grid size-7 -translate-y-1/2 place-items-center rounded-[3px] text-ink-soft hover:bg-ink/10 hover:text-ink"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Saring semester"
          className="flex flex-wrap items-center gap-2"
        >
          <span aria-hidden className="mr-1 text-sm text-kertas-soft">
            Semester
          </span>
          <Chip aktif={sem === null} onClick={() => setSem(null)}>
            Semua
          </Chip>
          {semester.map((s) => (
            <Chip key={s} aktif={sem === s} onClick={() => setSem(s)} label={`Semester ${s}`}>
              {s}
            </Chip>
          ))}
        </div>
      </div>

      {/* saat mencari, hasilnya yang didahulukan */}
      {!kata && matkul.length > 0 && (
        <div className="mt-10 overflow-x-clip sm:mt-12">
          <KipasPoster
            key={sem ?? "semua"}
            label="Poster mata kuliah"
            daftar={untukKipas(matkul).map((m, i) => ({
              href: `/matkul/${m.slug}`,
              label: `${m.nama}, semester ${m.semester}, ${m.jumlahCatatan} catatan`,
              judul: m.nama,
              sub: [`${m.jumlahCatatan} catatan`, labelSks(m)].filter(Boolean).join(" · "),
              warna: palet(m.warna).dark,
              poster: <PosterMatkul m={m} varian={i} />,
            }))}
          />
        </div>
      )}

      {kata && !kosong && (
        <div className="mx-auto mt-10 max-w-6xl px-5">
          <h2 aria-live="polite" className="text-sm font-semibold text-kertas-soft">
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
                    className="flex items-center gap-3 rounded-[4px] bg-kertas p-3 text-ink shadow-[3px_3px_0_rgb(0_0_0/.3)] transition-colors hover:bg-lembar"
                  >
                    <span
                      className="grid size-10 shrink-0 place-items-center rounded-[3px] text-white"
                      style={{ background: palet(m.warna).base }}
                    >
                      <IkonMatkulIcon ikon={m.ikon} size={20} weight="fill" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">
                        {c.judul}
                      </span>
                      <span className="block truncate text-xs text-ink-soft">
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
              className="mt-4 inline-block text-sm font-semibold text-lampu underline underline-offset-4"
            >
              Buka semua hasil dan saringannya
            </Link>
          ) : null}
        </div>
      )}

      {matkul.length > 0 && (
        <div className="mx-auto max-w-6xl px-5">
          <div className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 ${kata ? "mt-12" : "mt-20 sm:mt-24"}`}>
            <h2 className="font-serif text-2xl font-bold tracking-tight sm:text-[32px]">
              {kata ? "Mata kuliah yang cocok" : sem === null ? "Semua mata kuliah" : `Mata kuliah semester ${sem}`}
            </h2>
            <p className="text-sm text-kertas-soft/80">{matkul.length} mata kuliah</p>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {matkul.map((m) => (
              <MatkulCard key={m.slug} matkul={m} jumlah={m.jumlahCatatan} />
            ))}
          </div>
        </div>
      )}

      {kosong && (
        <EmptyState
          className="mx-5 mt-10 text-ink bg-kertas! sm:mx-auto sm:max-w-3xl"
          judul="Belum ada yang cocok"
          teks="Coba kata kunci lain, atau tampilkan semua semester."
          aksi={
            <button
              type="button"
              onClick={reset}
              className="rounded-[3px] bg-ink px-5 py-2.5 text-sm font-semibold text-white"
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
  label,
  children,
}: {
  aktif: boolean;
  onClick: () => void;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      aria-label={label}
      className={`h-10 min-w-10 shrink-0 rounded-[3px] px-3 text-sm font-semibold whitespace-nowrap transition-colors ${
        aktif
          ? "bg-lampu text-malam shadow-[3px_3px_0_rgb(0_0_0/.35)]"
          : "bg-malam-2 text-kertas-soft ring-1 ring-kertas/15 ring-inset hover:text-kertas"
      }`}
    >
      {children}
    </button>
  );
}

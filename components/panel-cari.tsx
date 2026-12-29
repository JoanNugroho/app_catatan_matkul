"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import type { MataKuliah } from "@/lib/data";
import { urlCari, type IsianCari } from "@/lib/cari";

type Props = {
  awal: IsianCari;
  matkul: Pick<MataKuliah, "slug" | "nama" | "kode" | "semester">[];
  semester: number[];
  tahunAjaran: string[];
};

const pilihan =
  "mt-1 h-11 w-full min-w-0 rounded-xl border border-isian bg-white px-3 text-base text-ink outline-none focus:border-ink sm:text-sm";

/** Kotak pencarian, saringan, dan urutan. Mengubah saringan langsung memuat hasil baru dari halaman pertama. */
export function PanelCari({ awal, matkul, semester, tahunAjaran }: Props) {
  const router = useRouter();
  const [memuat, mulai] = useTransition();
  const [isian, setIsian] = useState(awal);

  // ikut berubah saat alamatnya berganti dari luar (tombol kembali, hapus saringan)
  const kunci = urlCari(awal);
  const [kunciTerakhir, setKunciTerakhir] = useState(kunci);
  if (kunci !== kunciTerakhir) {
    setKunciTerakhir(kunci);
    setIsian(awal);
  }

  const buka = (v: IsianCari) => mulai(() => router.push(urlCari(v), { scroll: false }));

  function saring(kolom: keyof IsianCari, nilai: string) {
    const baru = { ...isian, [kolom]: nilai };
    const milik = matkul.find((m) => m.slug === baru.matkul);
    if (kolom === "semester" && nilai && String(milik?.semester) !== nilai) baru.matkul = "";
    setIsian(baru);
    buka(baru);
  }

  const pilih = (kolom: keyof IsianCari, label: string, isi: React.ReactNode) => (
    <label className="min-w-0 text-xs font-semibold text-ink-soft">
      {label}
      <select
        name={kolom}
        value={isian[kolom] ?? ""}
        onChange={(e) => saring(kolom, e.target.value)}
        className={pilihan}
      >
        {isi}
      </select>
    </label>
  );

  return (
    <form
      role="search"
      action="/cari"
      onSubmit={(e) => {
        e.preventDefault();
        buka(isian);
      }}
      aria-busy={memuat}
      className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.05)] sm:p-5"
    >
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="cari-kata" className="sr-only">
            Kata kunci
          </label>
          <MagnifyingGlass
            aria-hidden
            size={18}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
          />
          <input
            id="cari-kata"
            name="q"
            type="search"
            enterKeyHint="search"
            maxLength={120}
            value={isian.q ?? ""}
            onChange={(e) => setIsian({ ...isian, q: e.target.value })}
            placeholder="mis. normalisasi basis data"
            className="h-12 w-full rounded-xl border border-isian bg-white pr-3 pl-11 text-base outline-none placeholder:text-muted focus:border-ink sm:text-sm"
          />
        </div>
        <button
          type="submit"
          className="h-12 shrink-0 rounded-xl bg-ink px-5 text-sm font-semibold text-white hover:bg-black"
        >
          Cari
        </button>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {pilih(
          "semester",
          "Semester",
          <>
            <option value="">Semua</option>
            {semester.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </>,
        )}
        {pilih(
          "matkul",
          "Mata kuliah",
          <>
            <option value="">Semua</option>
            {matkul
              .filter((m) => !isian.semester || String(m.semester) === isian.semester || m.slug === isian.matkul)
              .map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.nama} ({m.kode})
                </option>
              ))}
          </>,
        )}
        {pilih(
          "tahunAjaran",
          "Tahun ajaran",
          <>
            <option value="">Semua</option>
            {tahunAjaran.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </>,
        )}
        {pilih(
          "tipeBerkas",
          "Tipe berkas",
          <>
            <option value="">Semua</option>
            <option value="pdf">PDF</option>
            <option value="jpg">JPG</option>
            <option value="png">PNG</option>
          </>,
        )}
        {pilih(
          "urut",
          "Urutkan",
          <>
            <option value="terbaru">Terbaru</option>
            <option value="rating">Rating terbanyak</option>
            <option value="unduhan">Unduhan terbanyak</option>
          </>,
        )}
      </div>
    </form>
  );
}

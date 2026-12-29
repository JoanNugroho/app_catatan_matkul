"use client";

import { useMemo, useRef, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { potongHalaman } from "@/lib/cari";
import type { CatatanRingkas } from "@/lib/kueri";
import { KartuCatatan } from "./kartu-catatan";
import { EmptyState } from "./empty-state";
import { Paginasi } from "./paginasi";

const URUTAN = {
  pertemuan: "Urut pertemuan",
  terbaru: "Terbaru",
  populer: "Paling disukai",
} as const;

export function DaftarCatatan({ daftar }: { daftar: CatatanRingkas[] }) {
  const [q, setQ] = useState("");
  const [urut, setUrut] = useState<keyof typeof URUTAN>("pertemuan");

  const [halaman, setHalaman] = useState(1);
  const atas = useRef<HTMLDivElement>(null);

  const hasil = useMemo(() => {
    const k = q.trim().toLowerCase();
    const f = daftar.filter(
      (c) =>
        !k ||
        c.judul.toLowerCase().includes(k) ||
        c.ringkasan.toLowerCase().includes(k) ||
        c.tag.some((t) => t.toLowerCase().includes(k)),
    );
    return [...f].sort((a, b) =>
      urut === "pertemuan"
        ? a.pertemuan - b.pertemuan
        : urut === "terbaru"
          ? b.tanggal.localeCompare(a.tanggal)
          : b.disukai - a.disukai,
    );
  }, [daftar, q, urut]);
  const hal = potongHalaman(hasil, halaman);

  return (
    <div ref={atas} className="scroll-mt-24">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="cari-catatan" className="sr-only">
            Cari catatan di mata kuliah ini
          </label>
          <MagnifyingGlass
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
          />
          <input
            id="cari-catatan"
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHalaman(1);
            }}
            placeholder="Cari judul atau topik"
            className="h-11 w-full rounded-xl border border-isian bg-white pr-3 pl-10 text-sm outline-none placeholder:text-muted focus:border-ink"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <span className="shrink-0">Urutkan</span>
          <select
            value={urut}
            onChange={(e) => {
              setUrut(e.target.value as keyof typeof URUTAN);
              setHalaman(1);
            }}
            className="h-11 rounded-xl border border-isian bg-white px-3 text-sm font-medium text-ink outline-none focus:border-ink"
          >
            {Object.entries(URUTAN).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>

      {hasil.length ? (
        <>
          <div className="mt-5 space-y-3">
            {hal.data.map((c) => (
              <KartuCatatan key={c.id} catatan={c} />
            ))}
          </div>
          <Paginasi
            halaman={hal.halaman}
            total={hal.total}
            onPilih={(n) => {
              setHalaman(n);
              atas.current?.scrollIntoView();
            }}
          />
        </>
      ) : (
        <EmptyState
          className="mt-5"
          judul={daftar.length ? "Tidak ada yang cocok" : "Rak ini masih kosong"}
          teks={
            daftar.length
              ? "Coba kata kunci lain."
              : "Jadilah yang pertama membagikan catatan untuk mata kuliah ini."
          }
        />
      )}
    </div>
  );
}

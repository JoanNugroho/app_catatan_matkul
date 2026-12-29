import type { CSSProperties } from "react";
import type { MataKuliah } from "@/lib/data";
import { ukuranJudul } from "@/lib/kipas";
import { palet } from "@/lib/warna";
import { GeoArt } from "./geo-art";
import { IkonMatkulIcon } from "./ikon-matkul";

const KERTAS = "#f6ecd9";

/** Poster kertas kusut untuk satu mata kuliah, digambar dari warna dan ikonnya. Ukurannya mengikuti wadah. */
export function PosterMatkul({ m, varian }: { m: MataKuliah; varian: number }) {
  const p = palet(m.warna);
  const gaya = [
    { latar: p.light, teks: p.pekat },
    { latar: KERTAS, teks: p.pekat },
    { latar: p.pekat, teks: KERTAS },
    { latar: p.dark, teks: "#ffffff" },
  ][varian % 4];

  return (
    <span className="poster" style={{ background: gaya.latar, color: gaya.teks }}>
      {varian % 4 === 0 && (
        <IkonMatkulIcon
          ikon={m.ikon}
          weight="fill"
          className="absolute -right-[8%] -bottom-[4%] h-auto w-[78%] -rotate-12"
          style={{ color: p.dark }}
        />
      )}
      {varian % 4 === 1 && (
        <span aria-hidden className="poster-titik" style={{ "--titik": p.dark } as CSSProperties} />
      )}
      {varian % 4 === 2 && (
        <svg viewBox="0 0 200 300" aria-hidden className="absolute inset-0 size-full">
          <circle cx="100" cy="216" r="112" fill={p.dark} fillOpacity=".55" />
          <circle cx="100" cy="216" r="84" fill={p.base} />
          <circle cx="100" cy="216" r="54" fill={p.light} />
          <path d="M0 238 Q52 214 104 236 T200 230 V300 H0Z" fill="#0e1626" />
        </svg>
      )}
      {varian % 4 === 3 && (
        <span className="absolute inset-x-[8%] bottom-[6%] block">
          <GeoArt warna={m.warna} seed={m.slug} terang className="block w-full" />
        </span>
      )}
      <span className="relative block p-[8%]">
        <span className="flex justify-between gap-2 text-[5cqw] font-bold tracking-wide uppercase">
          <span className="truncate">{m.kode}</span>
          <span className="shrink-0">Smt {m.semester}</span>
        </span>
        <span
          className="mt-[5cqw] line-clamp-5 block font-poster leading-[1.08] uppercase [overflow-wrap:anywhere]"
          style={{ fontSize: `${ukuranJudul(m.nama)}cqw` }}
        >
          {m.nama}
        </span>
      </span>
      <span aria-hidden className="poster-kusut" />
    </span>
  );
}

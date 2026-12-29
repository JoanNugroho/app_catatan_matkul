import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import type { MataKuliah } from "@/lib/data";
import { labelSks } from "@/lib/format";
import { palet } from "@/lib/warna";
import { IkonMatkulIcon } from "./ikon-matkul";

/** Kartu indeks mata kuliah: kertas bergaris dengan kepala berwarna, seperti kartu katalog perpustakaan. */
export function MatkulCard({ matkul, jumlah }: { matkul: MataKuliah; jumlah: number }) {
  const p = palet(matkul.warna);
  return (
    <div className="muncul flex">
      <Link
        href={`/matkul/${matkul.slug}`}
        className="kartu-indeks group flex min-w-0 flex-1 flex-col rounded-[4px] text-ink"
      >
        <span
          className="flex items-center gap-3 rounded-t-[4px] px-5 py-3 text-[13px] font-bold text-white"
          style={{ background: p.dark }}
        >
          <IkonMatkulIcon ikon={matkul.ikon} size={20} weight="fill" className="shrink-0" />
          <span className="truncate">{matkul.kode}</span>
          <span className="ml-auto shrink-0">Semester {matkul.semester}</span>
        </span>
        <span className="flex flex-1 flex-col px-5 pt-5 pb-4">
          <h3 className="font-serif text-[22px] leading-[1.15] font-bold tracking-tight [overflow-wrap:anywhere]">
            {matkul.nama}
          </h3>
          <span className="mt-2 text-sm leading-relaxed text-ink-soft">{matkul.deskripsi}</span>
          <span className="mt-auto flex items-center justify-between pt-6 text-sm text-ink-soft">
            <span>
              <span className="font-bold text-ink">{jumlah}</span> catatan
              {matkul.sks > 0 && ` · ${labelSks(matkul)}`}
            </span>
            <ArrowRight
              size={18}
              weight="bold"
              aria-hidden
              className="transition-transform group-hover:translate-x-1"
              style={{ color: p.dark }}
            />
          </span>
        </span>
      </Link>
    </div>
  );
}

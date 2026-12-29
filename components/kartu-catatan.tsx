import Link from "next/link";
import { DownloadSimple, Eye, Heart } from "@phosphor-icons/react/dist/ssr";
import { formatAngka, formatTanggal } from "@/lib/format";
import type { CatatanRingkas } from "@/lib/kueri";
import { palet } from "@/lib/warna";
import { Avatar } from "./avatar";
import { StatusPill } from "./ui";

type IsiKartu = Pick<
  CatatanRingkas,
  "id" | "judul" | "ringkasan" | "pertemuan" | "status" | "tanggal" | "dibaca" | "disukai" | "penulisDetail"
> & {
  matkulDetail: Pick<CatatanRingkas["matkulDetail"], "nama" | "warna">;
  jumlahUnduhan?: number;
  tipeBerkas?: string | null;
};

/** Satu baris catatan: judul ke halaman catatan, penulis ke profilnya. */
export function KartuCatatan({
  catatan,
  tampilkanMatkul = false,
}: {
  catatan: IsiKartu;
  tampilkanMatkul?: boolean;
}) {
  const { matkulDetail: m, penulisDetail: u } = catatan;
  const p = palet(m.warna);
  return (
    <article className="group relative flex overflow-hidden rounded-2xl bg-lembar shadow-kertas transition-transform duration-300 ease-out hover:-translate-y-1">
      <div
        className="relative flex w-[72px] shrink-0 flex-col items-center justify-center overflow-hidden text-kertas sm:w-28"
        style={{ background: p.dark }}
      >
        <span className="text-xs font-semibold">
          <span aria-hidden>Pert.</span>
          <span className="sr-only">Pertemuan</span>
        </span>
        <span className="mt-1 font-poster text-[40px] leading-none sm:text-[60px]">{catatan.pertemuan}</span>
        <span aria-hidden className="poster-kusut" />
      </div>
      <div className="min-w-0 flex-1 p-4 [overflow-wrap:anywhere] sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {tampilkanMatkul && (
            <span className="text-xs font-semibold" style={{ color: p.dark }}>
              {m.nama}
            </span>
          )}
          {catatan.tipeBerkas && (
            <span className="rounded-[3px] bg-canvas px-2.5 py-1 text-[11px] font-semibold text-ink-soft uppercase">
              {catatan.tipeBerkas}
            </span>
          )}
          <StatusPill status={catatan.status} />
        </div>
        <h3 className="mt-2 font-serif text-lg leading-snug font-bold tracking-tight sm:text-[22px]">
          {/* seluruh kartu bisa diklik lewat pseudo-element */}
          <Link
            href={`/catatan/${catatan.id}`}
            className="after:absolute after:inset-0 after:rounded-2xl group-hover:underline"
          >
            {catatan.judul}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
          {catatan.ringkasan}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
          <Link
            href={`/profil/${u.username}`}
            className="relative z-10 flex items-center gap-2 font-semibold text-ink hover:underline"
          >
            <Avatar nama={u.nama} warna={u.warna} foto={u.foto} size="xs" />
            {u.nama}
          </Link>
          <span>{formatTanggal(catatan.tanggal)}</span>
          <span className="flex items-center gap-1">
            <Eye aria-hidden /> {formatAngka(catatan.dibaca)}
          </span>
          <span className="flex items-center gap-1">
            <Heart aria-hidden weight="fill" className="text-[#c43a28]" />
            {catatan.disukai}
            <span className="sr-only">menilai bermanfaat</span>
          </span>
          {catatan.jumlahUnduhan !== undefined && (
            <span className="flex items-center gap-1">
              <DownloadSimple aria-hidden /> {formatAngka(catatan.jumlahUnduhan)}
              <span className="sr-only">unduhan</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

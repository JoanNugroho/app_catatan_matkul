import { DownloadSimple, Heart, Medal } from "@phosphor-icons/react/dist/ssr";
import type { BadgeProfil } from "@/lib/kueri";
import { SectionTitle } from "./ui";

const IKON = { catatan: Medal, rating: Heart, unduhan: DownloadSimple };

/** Badge di profil (SKPL-F-22). Pengunjung melihat yang sudah didapat; pemiliknya juga melihat yang sedang dikejar. */
export function RakBadge({ badge, milikSaya }: { badge: BadgeProfil[]; milikSaya: boolean }) {
  const daftar = milikSaya ? badge : badge.filter((b) => b.didapat);
  if (!daftar.length) return null;
  return (
    <section>
      <SectionTitle title="Badge" />
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {daftar.map((b) => {
          const Icon = IKON[b.metrik];
          return (
            <li key={b.kode} className={`flex gap-3 rounded-2xl p-4 ${b.didapat ? "bg-lampu text-malam" : "bg-lembar shadow-kertas"}`}>
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-full ${
                  b.didapat ? "bg-malam text-lampu" : "bg-canvas text-muted"
                }`}
              >
                <Icon size={20} weight={b.didapat ? "fill" : "regular"} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{b.nama}</p>
                <p className="mt-0.5 text-xs">{b.syarat}</p>
                {!b.didapat && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <div aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <div
                        className="h-full rounded-full bg-lampu-deep"
                        style={{ width: `${(b.capaian / b.target) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-ink-soft tabular-nums">
                      {b.capaian} dari {b.target}
                    </span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

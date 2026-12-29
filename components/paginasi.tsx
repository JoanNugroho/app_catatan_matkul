import Link from "next/link";
import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { nomorHalaman } from "@/lib/cari";

const kotak = "grid h-10 min-w-10 place-items-center rounded-[3px] px-3 text-sm font-semibold tabular-nums";

/** Navigasi halaman: pakai `href` kalau halamannya ada di alamat, atau `onPilih` kalau disimpan di komponen. */
export function Paginasi({
  halaman,
  total,
  href,
  onPilih,
}: {
  halaman: number;
  total: number;
  href?: (n: number) => string;
  onPilih?: (n: number) => void;
}) {
  if (total <= 1) return null;
  const tombol = (n: number, isi: React.ReactNode, label: string) => {
    const gaya = `${kotak} border border-line bg-lembar hover:border-ink`;
    return href ? (
      <Link href={href(n)} aria-label={label} className={gaya}>
        {isi}
      </Link>
    ) : (
      <button type="button" onClick={() => onPilih?.(n)} aria-label={label} className={gaya}>
        {isi}
      </button>
    );
  };
  return (
    <nav aria-label="Halaman" className="mt-8">
      <ul className="flex flex-wrap items-center justify-center gap-1.5">
        {halaman > 1 && <li>{tombol(halaman - 1, <CaretLeft aria-hidden />, "Halaman sebelumnya")}</li>}
        {nomorHalaman(halaman, total).map((n, i) => (
          <li key={n ?? `lewat-${i}`}>
            {n === null ? (
              <span aria-hidden className="px-1 text-ink-soft">
                …
              </span>
            ) : n === halaman ? (
              <span aria-current="page" aria-label={`Halaman ${n}`} className={`${kotak} bg-ink text-white`}>
                {n}
              </span>
            ) : (
              tombol(n, n, `Halaman ${n}`)
            )}
          </li>
        ))}
        {halaman < total && <li>{tombol(halaman + 1, <CaretRight aria-hidden />, "Halaman berikutnya")}</li>}
      </ul>
    </nav>
  );
}

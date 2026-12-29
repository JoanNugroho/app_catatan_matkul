import Link from "next/link";
import { CaretLeft } from "@phosphor-icons/react/dist/ssr";

/** Kerangka halaman situs: judul di atas latar malam, isinya di atas kertas krem. */
export function HalamanKertas({
  judul,
  sub,
  kembali,
  aksi,
  lebar = "max-w-2xl",
  tumpuk = true,
  children,
}: {
  judul: string;
  sub?: React.ReactNode;
  kembali?: { href: string; label: string };
  /** Tombol di samping judul. */
  aksi?: React.ReactNode;
  /** Lebar isi, kelas max-w-* dari Tailwind. */
  lebar?: string;
  /** Kartu pertama naik sampai menutupi batas malam dan kertas. */
  tumpuk?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="halaman-malam">
      <header className={`mx-auto px-5 pt-10 sm:pt-14 ${lebar} ${tumpuk ? "pb-24 sm:pb-28" : "pb-12 sm:pb-16"}`}>
        {kembali && (
          <Link
            href={kembali.href}
            className="mb-5 inline-flex items-center gap-1 text-sm font-medium text-kertas-soft underline-offset-4 hover:text-kertas hover:underline"
          >
            <CaretLeft aria-hidden /> {kembali.label}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div className="min-w-0">
            <h1 className="text-[40px] leading-[1.05] font-bold tracking-tight text-balance sm:text-[56px]">{judul}</h1>
            {sub && <p className="mt-3 max-w-[56ch] text-kertas-soft/85 sm:text-lg">{sub}</p>}
          </div>
          {aksi}
        </div>
      </header>
      <div className="min-h-[45vh] bg-kertas pb-24 text-ink sm:pb-32">
        <div className={`relative mx-auto px-5 ${lebar} ${tumpuk ? "-top-14" : "pt-10"}`}>{children}</div>
      </div>
    </div>
  );
}

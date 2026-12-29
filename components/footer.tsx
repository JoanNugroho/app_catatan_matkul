import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import { matkulPopuler } from "@/lib/kueri";
import { Kerangka } from "./kerangka";
import { PilihFooter } from "./pilih-footer";

export function Footer() {
  return <PilihFooter beranda={<FooterBeranda />} lain={<FooterRaksasa />} />;
}

const TAUTAN = [
  { href: "/matkul", label: "Mata kuliah" },
  { href: "/kirim", label: "Kirim catatan" },
  { href: "/kontributor", label: "Kontributor" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/#cara-kerja", label: "Cara kerja" },
];

/** Footer halaman lain: nama situs selebar layar, terbuka dari balik halaman saat digulir (ide: papertiger.com). */
function FooterRaksasa() {
  return (
    <footer className="footer-raksasa bg-[#0a101d] text-kertas">
      <div className="px-5 pt-8 pb-6 sm:px-8 sm:pt-10">
        <Link href="/" aria-label="Camat, ke beranda" className="block text-kertas transition-colors hover:text-lampu">
          <svg viewBox="0 0 240 78" aria-hidden className="block h-auto w-full font-poster" fill="currentColor">
            <text x="0" y="77" fontSize="88" textLength="240" lengthAdjust="spacingAndGlyphs">
              CAMAT
            </text>
          </svg>
        </Link>
        <div className="mt-8 flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-lg font-medium">
            {TAUTAN.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="garis-tautan inline-block py-1.5">
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="lg:max-w-md lg:text-right">
            <h2 className="text-sm text-kertas-soft/80">Mata kuliah populer</h2>
            <ul className="mt-1.5 flex flex-wrap gap-x-5 text-sm lg:justify-end [&_a]:inline-block [&_a]:py-1.5">
              <Suspense fallback={<TautanMemuat />}>
                <TautanPopuler />
              </Suspense>
            </ul>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-kertas/15 pt-5 text-sm text-kertas-soft/80">
          <p>© 2026 Camat. Dibuat untuk belajar bareng.</p>
          <Link href="/syarat" className="garis-tautan inline-block py-1">
            Syarat dan ketentuan
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** Footer beranda: gelap, menyambung suasana malam dari hero. */
function FooterBeranda() {
  return (
    <footer className="border-t border-kertas/10 bg-[#0a101d] text-kertas-soft">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="max-w-xs">
          <Link href="/" aria-label="Camat, ke beranda" className="inline-block">
            <Image src="/brand/camat-logo.webp" alt="" width={480} height={242} className="h-auto w-[112px]" />
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-kertas-soft/80">
            Catatan kuliah dari mahasiswa, untuk mahasiswa. Dirapikan per mata
            kuliah dan per pertemuan supaya gampang dicari.
          </p>
        </div>
        <div>
          <h2 className="font-serif text-base font-bold text-kertas">Mata kuliah populer</h2>
          <ul className="mt-3 space-y-2 text-sm text-kertas-soft/80">
            <Suspense fallback={<TautanMemuat />}>
              <TautanPopuler />
            </Suspense>
          </ul>
        </div>
        <div>
          <h2 className="font-serif text-base font-bold text-kertas">Camat</h2>
          <ul className="mt-3 space-y-2 text-sm text-kertas-soft/80">
            <li>
              <Link href="/kirim" className="hover:text-lampu">
                Kirim catatan
              </Link>
            </li>
            <li>
              <Link href="/kontributor" className="hover:text-lampu">
                Kontributor
              </Link>
            </li>
            <li>
              <Link href="/leaderboard" className="hover:text-lampu">
                Leaderboard
              </Link>
            </li>
            <li>
              <Link href="/#cara-kerja" className="hover:text-lampu">
                Cara kerja
              </Link>
            </li>
            <li>
              <Link href="/syarat" className="hover:text-lampu">
                Syarat dan ketentuan
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-kertas/10">
        <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-kertas-soft/60">
          © 2026 Camat. Dibuat untuk belajar bareng.
        </p>
      </div>
    </footer>
  );
}

async function TautanPopuler() {
  await connection();
  return (await matkulPopuler(4)).map((m) => (
    <li key={m.slug}>
      <Link href={`/matkul/${m.slug}`} className="hover:text-lampu">
        {m.nama}
      </Link>
    </li>
  ));
}

function TautanMemuat() {
  return ["w-40", "w-28", "w-36", "w-32"].map((lebar) => (
    <li key={lebar} aria-hidden>
      <Kerangka className={`h-5 bg-kertas/10 ${lebar}`} />
    </li>
  ));
}

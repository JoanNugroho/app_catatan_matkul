"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";

/**
 * Kerangka footer (ide gerak: "Wordmark Reveal Footer" dari @dhxwhy di 21st.dev).
 * data-tampil menyala saat tulisan raksasanya sudah terlihat; gerak hurufnya, pantulannya, lalu baris
 * statusnya diatur di globals.css (.kaki). Setelah tulisannya keluar layar, geraknya disiapkan lagi.
 */
export function PanggungFooter({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [tampil, setTampil] = useState(false);

  useEffect(() => {
    const tulisan = ref.current?.querySelector(".tulisan");
    if (!tulisan) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) setTampil(false);
        else if (e.intersectionRatio >= 0.5) setTampil(true);
      },
      { threshold: [0, 0.5] },
    );
    io.observe(tulisan);
    return () => io.disconnect();
  }, []);

  return (
    <footer ref={ref} data-tampil={tampil} className="kaki bg-[#0a101d] text-kertas">
      {children}
    </footer>
  );
}

const WILAYAH = [
  { nama: "WIB", zona: "Asia/Jakarta" },
  { nama: "WITA", zona: "Asia/Makassar" },
  { nama: "WIT", zona: "Asia/Jayapura" },
];
const MENIT = 60_000;

/** Berdetak tepat di pergantian menit. */
function tiapMenit(ubah: () => void) {
  let id = 0;
  const jadwalkan = () => {
    id = window.setTimeout(() => {
      ubah();
      jadwalkan();
    }, MENIT - (Date.now() % MENIT) + 20);
  };
  jadwalkan();
  return () => clearTimeout(id);
}
const menitIni = () => Math.floor(Date.now() / MENIT);

/** Jam di tiga zona waktu Indonesia. Kosong sampai skripnya jalan, karena server tidak tahu kapan halaman dibuka. */
export function JamIndonesia() {
  const menit = useSyncExternalStore(tiapMenit, menitIni, () => 0);
  return (
    <ul aria-label="Jam di Indonesia" className="flex items-center gap-x-4 tabular-nums">
      {WILAYAH.map(({ nama, zona }, i) => (
        <li key={nama} className="overflow-hidden leading-5">
          <span className="kaki-jam flex gap-1.5" style={{ "--i": i } as CSSProperties}>
            {nama}
            <span className="min-w-[5ch] font-semibold text-kertas">
              {menit > 0 &&
                new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zona }).format(menit * MENIT)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

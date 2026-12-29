"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type Langkah = { judul: string; teks: string; poster: ReactNode };

/**
 * Poster langkah yang bertumpuk saat digulir (ide gerak: papertiger.com). Di layar lebar tiap poster
 * menempel, poster berikutnya menutupinya, dan yang tertutup mengecil serta meredup. Di HP jadi daftar biasa.
 */
export function TumpukanLangkah({ langkah }: { langkah: Langkah[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [aktif, setAktif] = useState(0);

  useEffect(() => {
    const ol = ref.current;
    if (!ol) return;
    const butir = [...ol.querySelectorAll<HTMLElement>(":scope > li")];
    const garis = [...(ol.parentElement?.querySelectorAll<HTMLElement>("[data-garis]") ?? [])];
    const lebar = window.matchMedia("(min-width: 768px)");
    let raf = 0;
    function ukur() {
      raf = 0;
      if (!lebar.matches || !butir[0]?.offsetHeight) return;
      const lekat = parseFloat(getComputedStyle(butir[0]).top) || 0;
      const atas = butir.map((li) => li.getBoundingClientRect().top - lekat);
      const jarak = window.innerHeight - lekat;
      let kini = 0;
      // seberapa tertutup poster ke-i oleh poster sesudahnya, 0 sampai 1
      const tutup = butir.map((_, i) => (i + 1 < butir.length ? 1 - Math.min(1, Math.max(0, atas[i + 1] / jarak)) : 0));
      butir.forEach((li, i) => {
        li.style.setProperty("--tutup", tutup[i].toFixed(3));
        // teks berganti saat poster baru sudah menutupi separuh layar
        if (i && atas[i] < jarak * 0.45) kini = i;
      });
      garis.forEach((g, i) => {
        const isi = i < kini ? 1 : i > kini ? 0 : i === butir.length - 1 ? 1 : Math.min(1, tutup[i] / 0.55);
        g.style.transform = `scaleX(${isi.toFixed(3)})`;
      });
      setAktif(kini);
    }
    const jadwal = () => {
      raf ||= requestAnimationFrame(ukur);
    };
    jadwal();
    window.addEventListener("scroll", jadwal, { passive: true });
    window.addEventListener("resize", jadwal);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", jadwal);
      window.removeEventListener("resize", jadwal);
    };
  }, []);

  return (
    <div className="relative">
      <ol ref={ref} className="tumpukan">
        {langkah.map((l, i) => (
          <li key={l.judul} data-aktif={i === aktif || undefined}>
            <div aria-hidden className="tumpukan-poster">
              {l.poster}
            </div>
            <div className="tumpukan-teks">
              <h3 className="font-poster text-[40px] leading-[1.05] uppercase md:text-[clamp(44px,5vw,84px)]">{l.judul}</h3>
              <p className="mx-auto mt-4 max-w-[34ch] text-lg leading-relaxed text-kertas-soft md:mx-0 md:mt-6 md:text-xl">{l.teks}</p>
            </div>
          </li>
        ))}
      </ol>
      {/* penanda langkah yang sedang tampil; urutannya sudah terbaca dari daftar di atas */}
      <div aria-hidden className="tumpukan-penanda">
        <div>
          {langkah.map((l, i) => (
            <p key={l.judul} className={`relative flex gap-4 border-t border-kertas/15 py-3.5 text-sm font-semibold transition-colors ${i === aktif ? "text-kertas" : "text-kertas/55"}`}>
              <span className="tabular-nums">0{i + 1}</span> {l.judul}
              <span data-garis className="absolute inset-x-0 -bottom-px h-0.5 origin-left bg-lampu" style={{ transform: "scaleX(0)" }} />
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useImperativeHandle, useRef, type ComponentProps, type Ref } from "react";
import { gelinding, jalurKaret, LAMA_TARIK, lepas, lontarkan, tarik, terbang, TITIK_PX, turun, type Bola, type Karet, type Titik } from "@/lib/ketapel";

export type KendaliSandi = {
  /** Kosongkan isiannya dengan melempar titik-titiknya. Selesai saat karetnya dilepas. */
  lempar: () => Promise<void>;
};

const DATAR: Karet = { dalam: 0, runcing: 0 };
/** Titik lebih dari ini tidak menambah apa-apa di layar. */
const MAKS_TITIK = 40;

/**
 * Isian sandi yang garis bawahnya karet ketapel (ide gerak: "Slingshot Field" dari @renderloop).
 * Isiannya sendiri tetap `<input type="password">` biasa, jadi pengelola sandi dan pembaca layar
 * tidak terganggu; karet dan titiknya cuma digambar di atasnya.
 */
export function IsianSandi({ ref, className = "", ...props }: Omit<ComponentProps<"input">, "ref" | "type"> & { ref?: Ref<KendaliSandi> }) {
  const kotakRef = useRef<HTMLDivElement>(null);
  const mesin = useRef<ReturnType<typeof buatKetapel> | null>(null);

  useEffect(() => {
    const m = buatKetapel(kotakRef.current!);
    mesin.current = m;
    return () => {
      m.berhenti();
      mesin.current = null;
    };
  }, []);
  useImperativeHandle(ref, () => ({ lempar: () => mesin.current?.lempar() ?? Promise.resolve() }), []);

  return (
    <div ref={kotakRef} className="ketapel">
      <input {...props} type="password" onInput={() => mesin.current?.petik()} className={`block rounded-b-none! border-b-transparent! ${className}`} />
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="ketapel-karet">
        <path d="M0 0H100" vectorEffect="non-scaling-stroke" />
      </svg>
      <div aria-hidden className="ketapel-titik" />
    </div>
  );
}

/** Lebar satu titik sandi bawaan peramban. Tiap peramban berbeda, jadi diukur dari salinan isiannya. */
function lebarHuruf(input: HTMLInputElement) {
  const salinan = input.cloneNode() as HTMLInputElement;
  for (const a of ["id", "name", "required"]) salinan.removeAttribute(a);
  salinan.style.cssText = "position:absolute;visibility:hidden;width:1px;padding:0";
  input.parentElement!.append(salinan);
  const lebar = (n: number) => ((salinan.value = "x".repeat(n)), salinan.scrollWidth);
  const hasil = (lebar(42) - lebar(2)) / 40;
  salinan.remove();
  return hasil || 8;
}

function buatKetapel(kotak: HTMLDivElement) {
  const input = kotak.querySelector("input")!;
  const garis = kotak.querySelector<SVGPathElement>(".ketapel-karet path")!;
  const wadah = kotak.querySelector<HTMLElement>(".ketapel-titik")!;
  const gerakMinimal = matchMedia("(prefers-reduced-motion: reduce)");
  let bingkai = 0;
  let lalu = 0;
  let tahap: "diam" | "tarik" | "lepas" = "diam";
  let t = 0;
  let maks = 0;
  let tombol: HTMLElement | null = null;
  let jarakTombol = 0;
  let titik: (Titik & { el: HTMLElement })[] = [];
  let bola: (Bola & { el: HTMLElement })[] = [];
  let langit: HTMLElement | null = null;
  let kabari = () => {};

  const buatTitik = (induk: HTMLElement) => {
    const el = document.createElement("span");
    el.className = "ketapel-bulir";
    induk.append(el);
    return el;
  };

  const lepaskan = () => {
    const r = kotak.getBoundingClientRect();
    langit ??= Object.assign(document.createElement("div"), { className: "ketapel-langit", ariaHidden: "true" });
    document.body.append(langit);
    const naik = Math.min(460, Math.max(180, r.bottom - 60));
    for (const b of lontarkan(titik, naik)) bola.push({ ...b, x: r.left + b.x, y: r.bottom + b.y, el: buatTitik(langit) });
    wadah.replaceChildren();
    titik = [];
    tahap = "lepas";
    t = 0;
    delete kotak.dataset.tarik;
    kabari();
  };

  const langkah = (kini: number) => {
    const dt = Math.min(0.034, Math.max(0, (kini - lalu) / 1000));
    lalu = kini;
    t += dt;
    let karet = tahap === "tarik" ? tarik(t, maks) : tahap === "lepas" ? lepas(t, maks) : DATAR;

    if (tahap === "tarik") {
      gelinding(titik, karet, kotak.offsetWidth, dt);
      const besar = Math.min(1, 0.6 + t * 3);
      for (const d of titik) d.el.style.transform = `translate(${d.x}px, ${d.y}px) scale(${besar})`;
      if (t >= LAMA_TARIK) lepaskan();
    } else if (tahap === "lepas" && t > 0.6) {
      tahap = "diam";
      karet = DATAR;
    }
    garis.setAttribute("d", karet === DATAR ? "M0 0H100" : jalurKaret(karet));
    // kantong karetnya menekan tombol sedikit
    if (tombol) tombol.style.translate = `0 ${Math.max(0, karet.dalam - jarakTombol).toFixed(1)}px`;

    if (bola.length) {
      const r = kotak.getBoundingClientRect();
      bola = bola.filter((b) => {
        const hidup = terbang(b, dt, innerWidth, innerHeight);
        // selama melecut, karetnya masih mendorong titiknya
        if (tahap === "lepas" && t < 0.1) b.y = Math.min(b.y, r.bottom + turun(karet, (b.x - r.left) / r.width) - TITIK_PX / 2);
        b.el.style.transform = `translate(${b.x}px, ${b.y}px) scale(${b.besar})`;
        b.el.style.opacity = String(Math.min(1, 1.25 - b.pudar * 2.5));
        if (!hidup) b.el.remove();
        return hidup;
      });
      if (!bola.length) langit?.remove();
    }

    if (tahap !== "diam" || bola.length) bingkai = requestAnimationFrame(langkah);
    else {
      bingkai = 0;
      if (tombol) tombol.style.translate = "";
      tombol = null;
    }
  };

  const bangun = () => {
    if (bingkai) return;
    lalu = performance.now();
    bingkai = requestAnimationFrame(langkah);
  };

  /** Karetnya bergetar sedikit tiap kali diketik. */
  const petik = (kuat = 2.5) => {
    if (gerakMinimal.matches || tahap === "tarik") return;
    tahap = "lepas";
    t = 0;
    maks = kuat;
    bangun();
  };

  const lempar = () => {
    const n = input.value.length;
    if (tahap === "tarik") return Promise.resolve();
    if (gerakMinimal.matches || !n) {
      input.value = "";
      petik(6);
      return Promise.resolve();
    }
    const w = lebarHuruf(input);
    const awal = parseFloat(getComputedStyle(input).paddingLeft) + input.clientLeft - input.scrollLeft;
    const tinggi = kotak.offsetHeight;
    wadah.replaceChildren();
    titik = [];
    for (let i = 0; i < n && titik.length < MAKS_TITIK; i++) {
      const x = awal + w * (i + 0.5);
      if (x > 8 && x < kotak.offsetWidth - 8) titik.push({ x, y: -tinggi / 2, vx: 0, vy: 0, el: buatTitik(wadah) });
    }
    // dikosongkan sekarang: huruf yang diketik selama karetnya ditarik jadi awal sandi berikutnya
    input.value = "";
    kotak.dataset.tarik = "";

    const dasar = kotak.getBoundingClientRect().bottom;
    const kirim = input.form?.querySelector<HTMLElement>("[type=submit]") ?? null;
    jarakTombol = kirim ? kirim.getBoundingClientRect().top - dasar : Infinity;
    tombol = jarakTombol < 100 ? kirim : null;
    maks = tombol ? jarakTombol + 4 : 52;
    tahap = "tarik";
    t = 0;
    bangun();
    return new Promise<void>((selesai) => {
      // jaga-jaga kalau tabnya disembunyikan dan bingkainya berhenti
      const darurat = setTimeout(selesai, 1200);
      kabari = () => {
        clearTimeout(darurat);
        kabari = () => {};
        selesai();
      };
    });
  };

  const berhenti = () => {
    cancelAnimationFrame(bingkai);
    bingkai = 0;
    tahap = "diam";
    titik = [];
    bola = [];
    wadah.replaceChildren();
    langit?.replaceChildren();
    langit?.remove();
    garis.setAttribute("d", "M0 0H100");
    if (tombol) tombol.style.translate = "";
    tombol = null;
    delete kotak.dataset.tarik;
    kabari();
  };

  return { lempar, petik: () => petik(), berhenti };
}

"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from "react";
import { arahkan, bentukAtas, bentukSisi, gerakkan, JEDA_SUSUL, LUAR, px, tenang, tepiDi, TINGGI_ATAS, type Tepi } from "@/lib/cair";
import { FormAuth } from "./form-auth";

type Mode = "masuk" | "daftar";

/** Sama dengan media query `.cair` di globals.css: di luar ini kartunya satu kolom, panelnya di atas. */
const SISI = "(min-width: 1024px)";
const BESAR_ATAS = 0.55;
const TETES = 14;

const ISI = {
  masuk: { judul: "Masuk", sub: "Masuk untuk mengirim catatan atau melaporkan catatan yang bermasalah.", sapa: "Halo lagi", pesan: "Catatan teman-temanmu masih di sini." },
  daftar: { judul: "Buat akun", sub: "Gratis. Dengan akun kamu bisa membagikan catatan kuliahmu.", sapa: "Ayo gabung", pesan: "Satu akun untuk mengunduh, menilai, dan membagikan catatan." },
} as const;

/** Bentuk panel saat diam. Ditulis sebagai gaya, jadi sudah benar sebelum skripnya jalan. */
const tengah = tepiDi(0).x.map((n) => `calc(50% + ${n.toFixed(1)}px)`);
const DIAM = {
  masuk: bentukSisi(tengah.map(() => "0%"), tengah),
  daftar: bentukSisi(tengah, tengah.map(() => "100%")),
  atas: bentukAtas(tepiDi(TINGGI_ATAS, BESAR_ATAS).x),
};

/**
 * Kartu masuk dan daftar dengan panel cair (ide gerak: "Liquid sign-in" dari meldroo.hq).
 * - layar lebar: daftar di kiri, masuk di kanan, panelnya menyeberang menutupi salah satunya
 * - HP dan tablet: panelnya turun menutupi kartu, formnya bertukar, lalu panelnya naik lagi
 * - gerak minimal: langsung berganti
 */
export function PanggungMasuk() {
  const mode: Mode = useSelectedLayoutSegment() === "daftar" ? "daftar" : "masuk";
  const kartuRef = useRef<HTMLDivElement>(null);
  const cairRef = useRef<ReturnType<typeof buatCair> | null>(null);
  const terakhir = useRef(mode);
  const asal = useRef(0.8);

  useLayoutEffect(() => {
    const kartu = kartuRef.current;
    if (!kartu) return;
    const cair = buatCair(kartu);
    cairRef.current = cair;
    return () => {
      cair.berhenti();
      cairRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    if (terakhir.current === mode) return;
    const dari = terakhir.current;
    terakhir.current = mode;
    // sandi yang sudah diketik di form yang ditinggalkan tidak boleh tertinggal di halaman
    for (const el of kartuRef.current?.querySelectorAll<HTMLInputElement>(`[data-form="${dari}"] [name="password"]`) ?? []) el.value = "";
    cairRef.current?.pindah(dari, mode, asal.current);
  }, [mode]);

  // titik yang diklik jadi pangkal gelombangnya
  useEffect(() => {
    const kartu = kartuRef.current;
    if (!kartu) return;
    const catat = (e: PointerEvent) => {
      const r = kartu.getBoundingClientRect();
      asal.current = matchMedia(SISI).matches ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
    };
    kartu.addEventListener("pointerdown", catat);
    return () => kartu.removeEventListener("pointerdown", catat);
  }, []);

  return (
    <div className="halaman-malam">
      <div className="mx-auto max-w-[1080px] px-5 pt-8 pb-20 sm:pt-12 sm:pb-28">
        <div ref={kartuRef} data-mode={mode} className="cair">
          {(["daftar", "masuk"] as const).map((m) => (
            <section key={m} data-form={m} inert={m !== mode} aria-labelledby={`judul-${m}`} className="cair-form">
              <h1 id={`judul-${m}`} tabIndex={-1} className="text-[34px] leading-[1.1] font-bold tracking-tight outline-none sm:text-[40px]">
                {ISI[m].judul}
              </h1>
              <p className="mt-2 mb-6 text-sm text-ink-soft">{ISI[m].sub}</p>
              <FormAuth mode={m} />
            </section>
          ))}
          <div
            aria-hidden
            className="cair-panel"
            style={{ "--cair-sisi": DIAM[mode], "--cair-atas": DIAM.atas } as CSSProperties}
          >
            <svg viewBox="0 0 400 400" className="cair-surya">
              <circle cx="200" cy="200" r="200" fill="#e39a3b" fillOpacity=".5" />
              <circle cx="200" cy="200" r="148" fill="#e39a3b" />
              <circle cx="200" cy="200" r="94" fill="#fbe3b4" />
            </svg>
            <span className="poster-kusut" />
            {(["daftar", "masuk"] as const).map((m) => (
              <div key={m} data-teks={m} className="cair-teks">
                <p className="font-poster text-[44px] leading-[1.05] uppercase lg:text-[76px]">{ISI[m].sapa}</p>
                <p className="mt-2 max-w-[26ch] text-sm font-medium lg:mt-4 lg:text-base">{ISI[m].pesan}</p>
              </div>
            ))}
          </div>
          {Array.from({ length: TETES }, (_, i) => (
            <span key={i} aria-hidden className="cair-tetes" />
          ))}
        </div>
      </div>
    </div>
  );
}

type Tetes = { x: number; y: number; vx: number; vy: number; umur: number; besar: number; lahir: number; u: number };

/** Mesin geraknya. Selama bergerak ia menulis langsung ke gaya panel; saat tenang, gayanya dilepas lagi. */
function buatCair(kartu: HTMLDivElement) {
  const panel = kartu.querySelector<HTMLElement>(".cair-panel")!;
  const bulir = [...kartu.querySelectorAll<HTMLElement>(".cair-tetes")];
  let bingkai = 0;
  let depan: Tepi | null = null; // kanan (layar lebar) atau bawah (HP)
  let kiri: Tepi | null = null;
  let tampil: Mode | null = null; // form yang masih terlihat di HP selama panelnya turun

  const fokus = (mode: Mode) => {
    const kini = document.activeElement;
    // hanya kalau fokusnya memang ada di kartu ini atau ikut hilang bersama form lama
    if (kini && kini !== document.body && !kartu.contains(kini)) return;
    kartu.querySelector<HTMLElement>(`#judul-${mode}`)?.focus({ preventScroll: true });
  };

  const selesai = () => {
    cancelAnimationFrame(bingkai);
    bingkai = 0;
    depan = kiri = tampil = null;
    panel.style.clipPath = "";
    delete kartu.dataset.lama;
    delete kartu.dataset.gerak;
    for (const b of bulir) b.style.opacity = "0";
  };

  /** Bulir terlempar dari tepi yang sedang melaju; kecepatannya diisi saat bulirnya lahir. */
  const siapkanTetes = (asal: number): Tetes[] =>
    bulir.map(() => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      umur: 0.45 + Math.random() * 0.35,
      besar: 0.5 + Math.random() * 1.1,
      lahir: 0.14 + Math.random() * 0.34,
      u: Math.min(0.98, Math.max(0.02, asal + (Math.random() - 0.5) * 0.7)),
    }));

  function pindah(dari: Mode, ke: Mode, asal: number) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      selesai();
      fokus(ke);
      return;
    }
    cancelAnimationFrame(bingkai);
    const sisi = matchMedia(SISI).matches;
    const W = kartu.offsetWidth;
    let H = kartu.offsetHeight;
    // diklik lagi saat masih bergerak: lanjut dari bentuk sekarang, jangan mulai dari awal
    if (sisi) {
      kiri ??= tepiDi(dari === "masuk" ? -LUAR : W / 2);
      depan ??= tepiDi(dari === "masuk" ? W / 2 : W + LUAR);
    } else {
      depan ??= tepiDi(TINGGI_ATAS, BESAR_ATAS);
      tampil ??= dari;
      kartu.dataset.lama = tampil;
      H = kartu.offsetHeight;
    }
    kartu.dataset.gerak = "";
    if (sisi) fokus(ke);

    const tetes = siapkanTetes(asal);
    let t = 0;
    let lalu = performance.now();
    let tutup = Infinity; // saat panel menutupi seluruh kartu (HP)

    const langkah = (kini: number) => {
      const dt = Math.min(0.034, Math.max(0, (kini - lalu) / 1000));
      lalu = kini;
      t += dt;
      const tepi = depan!;
      if (sisi) {
        const [dulu, susul] = ke === "daftar" ? [tepi, kiri!] : [kiri!, tepi];
        arahkan(dulu, ke === "daftar" ? W + LUAR : -LUAR, dt, t, asal);
        arahkan(susul, W / 2, dt, t, asal, JEDA_SUSUL);
        gerakkan(tepi, dt);
        gerakkan(kiri!, dt);
        panel.style.clipPath = bentukSisi(px(kiri!.x), px(tepi.x));
      } else {
        if (tutup === Infinity) arahkan(tepi, H + LUAR, dt, t, asal);
        else arahkan(tepi, TINGGI_ATAS, dt, t, asal, tutup + 0.06);
        gerakkan(tepi, dt);
        if (tutup === Infinity && Math.min(...tepi.x) > H) {
          tutup = t;
          tampil = ke;
          kartu.dataset.lama = ke;
          H = kartu.offsetHeight;
          for (let i = 0; i < tepi.x.length; i++) {
            tepi.x[i] = Math.max(H + 8, Math.min(tepi.x[i], H + LUAR));
            tepi.tuju[i] = tepi.x[i];
            tepi.v[i] = 0;
          }
          const atas = kartu.getBoundingClientRect().top;
          if (atas < 0) window.scrollBy({ top: atas - 96, behavior: "instant" });
          fokus(ke);
        }
        panel.style.clipPath = bentukAtas(tepi.x);
      }

      const sumber = sisi && ke === "masuk" ? kiri! : tepi;
      tetes.forEach((b, i) => {
        const umur = t - b.lahir;
        const el = bulir[i];
        if (umur < 0 || umur > b.umur) {
          el.style.opacity = "0";
          return;
        }
        if (!b.x && !b.y) {
          const n = Math.round(b.u * (sumber.x.length - 1));
          const maju = sumber.v[n] * (1.15 + Math.random() * 0.55);
          const samping = (Math.random() - 0.6) * 320;
          [b.x, b.y, b.vx, b.vy] = sisi ? [sumber.x[n], b.u * H, maju, samping] : [b.u * W, sumber.x[n], samping, maju];
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 900 * dt;
        const kecil = b.besar * (1 - (umur / b.umur) ** 2);
        el.style.opacity = "1";
        el.style.transform = `translate(${b.x}px, ${b.y}px) scale(${kecil * 1.25}, ${kecil})`;
      });

      const beres = tenang(tepi) && (sisi ? tenang(kiri!) && t > 1 : t > tutup + 0.4);
      if (beres || t > 4) selesai();
      else bingkai = requestAnimationFrame(langkah);
    };
    bingkai = requestAnimationFrame(langkah);
  }

  return { pindah, berhenti: selesai };
}

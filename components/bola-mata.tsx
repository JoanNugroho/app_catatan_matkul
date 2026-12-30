"use client";

import { useEffect, useRef } from "react";
import { arahKe, DIAM, kelopak, transformMata, type Titik } from "@/lib/mata";

/*
 * Satu putaran animasi untuk semua ikon profil di halaman; hanya yang terlihat di layar yang digerakkan.
 * Mata mengikuti kursor, lalu melirik sendiri kalau kursornya diam. Putarannya berhenti saat tidak ada
 * yang bergerak, dan tidak pernah jalan kalau pengguna meminta gerak minimal.
 */
type Bola = {
  svg: SVGSVGElement;
  kini: Titik;
  lirik: Titik;
  lirikPada: number;
  kedipPada: number;
};

const DIAM_MS = 3000;
const terlihat = new Map<Element, Bola>();
const semua = new Map<Element, Bola>();
let kursor = { x: 0, y: 0, pada: -Infinity };
let frame = 0;
let tunda = 0;
let io: IntersectionObserver | null = null;
let gerakMinimal: MediaQueryList | null = null;

const acak = (min: number, max: number) => min + Math.random() * (max - min);

function bangun() {
  clearTimeout(tunda);
  if (!frame && terlihat.size && !gerakMinimal?.matches) frame = requestAnimationFrame(putaran);
}

function putaran(kini: number) {
  frame = 0;
  const ikut = kini - kursor.pada < DIAM_MS;
  let bergerak = false;
  let berikut = ikut ? kursor.pada + DIAM_MS : Infinity;
  // semua ukuran dibaca dulu, baru ditulis, supaya tata letak tidak dihitung berulang
  const tujuan = [...terlihat.values()].map((b) => {
    if (ikut) {
      const r = b.svg.getBoundingClientRect();
      return arahKe(kursor.x - r.left - r.width / 2, kursor.y - r.top - r.height / 2);
    }
    if (kini >= b.lirikPada) {
      b.lirik = Math.random() < 0.35 ? DIAM : { x: acak(-0.7, 0.7), y: acak(-0.4, 0.5) };
      b.lirikPada = kini + acak(1200, 3800);
    }
    berikut = Math.min(berikut, b.lirikPada);
    return b.lirik;
  });
  [...terlihat.values()].forEach((b, i) => {
    const [dx, dy] = [tujuan[i].x - b.kini.x, tujuan[i].y - b.kini.y];
    const laju = ikut ? 0.16 : 0.1;
    b.kini = { x: b.kini.x + dx * laju, y: b.kini.y + dy * laju };
    if (kini > b.kedipPada + 180) b.kedipPada = kini + acak(2200, 6000);
    const kedip = kelopak(kini - b.kedipPada);
    if (kini >= b.kedipPada || Math.abs(dx) + Math.abs(dy) > 0.004) bergerak = true;
    berikut = Math.min(berikut, b.kedipPada);
    const [kiri, kanan] = b.svg.children;
    kiri.setAttribute("transform", transformMata(-1, b.kini, kedip));
    kanan.setAttribute("transform", transformMata(1, b.kini, kedip));
  });
  if (bergerak) frame = requestAnimationFrame(putaran);
  else if (berikut < Infinity) tunda = window.setTimeout(bangun, Math.max(16, berikut - kini));
}

function saatKursor(e: PointerEvent) {
  kursor = { x: e.clientX, y: e.clientY, pada: performance.now() };
  bangun();
}

function pasang(svg: SVGSVGElement) {
  if (!io) {
    gerakMinimal = matchMedia("(prefers-reduced-motion: reduce)");
    io = new IntersectionObserver((isi) => {
      for (const { target, isIntersecting } of isi) {
        const b = semua.get(target);
        if (b && isIntersecting) terlihat.set(target, b);
        else terlihat.delete(target);
      }
      bangun();
    });
  }
  if (!semua.size) {
    window.addEventListener("pointermove", saatKursor, { passive: true });
    gerakMinimal?.addEventListener("change", bangun);
  }
  const kini = performance.now();
  semua.set(svg, { svg, kini: DIAM, lirik: DIAM, lirikPada: kini + acak(600, 2500), kedipPada: kini + acak(1500, 5000) });
  io.observe(svg);
  return () => {
    io?.unobserve(svg);
    semua.delete(svg);
    terlihat.delete(svg);
    if (semua.size) return;
    window.removeEventListener("pointermove", saatKursor);
    gerakMinimal?.removeEventListener("change", bangun);
    cancelAnimationFrame(frame);
    clearTimeout(tunda);
    frame = 0;
  };
}

/** Sepasang mata di ikon profil. `besar` menebalkan matanya supaya tetap terbaca di ikon kecil. */
export function BolaMata({ besar = false }: { besar?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => (ref.current ? pasang(ref.current) : undefined), []);
  const mata = {
    y1: besar ? -0.17 : -0.14,
    y2: besar ? 0.17 : 0.14,
    stroke: "currentColor",
    strokeWidth: besar ? 0.19 : 0.13,
    strokeLinecap: "round" as const,
  };
  return (
    <svg ref={ref} viewBox="-1 -1 2 2" className="absolute inset-0 size-full text-[#0c0c10]">
      <line {...mata} transform={transformMata(-1, DIAM)} />
      <line {...mata} transform={transformMata(1, DIAM)} />
    </svg>
  );
}

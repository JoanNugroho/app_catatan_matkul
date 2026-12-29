"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { lajurLengkung, pilihDariKursor, posisiKipas } from "@/lib/kipas";
import { sfx } from "@/lib/suara";

/** Sama dengan media query `.kipas` di globals.css: di luar ini posternya digeser dengan jari. */
const KIPAS = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";
const LAJUR = 8;

export type ItemKipas = {
  href: string;
  /** Nama tautan untuk pembaca layar. */
  label: string;
  judul: string;
  sub: string;
  /** Warna tirai saat posternya dibuka. */
  warna: string;
  poster: ReactNode;
};

/**
 * Deretan poster yang berdiri seperti kipas (ide gerak: papertiger.com).
 * - mouse: posisi kursor memilih poster, kertasnya melengkung saat meluncur lalu membal rata lagi
 * - sentuh: digeser jari, berhenti pas di satu poster
 * - keyboard: satu perhentian Tab, panah kiri/kanan berpindah poster
 */
export function KipasPoster({
  daftar,
  label,
  mulaiTengah = false,
}: {
  daftar: ItemKipas[];
  label: string;
  /** Di HP mulai dari poster tengah juga, bukan dari yang pertama. */
  mulaiTengah?: boolean;
}) {
  const router = useRouter();
  const ulRef = useRef<HTMLUListElement>(null);
  const tengah = Math.floor((daftar.length - 1) / 2);
  const [aktif, setAktif] = useState(tengah);
  const pilihRef = useRef<(i: number) => void>(() => {});

  useEffect(() => {
    const ul = ulRef.current;
    if (!ul) return;
    const mq = window.matchMedia(KIPAS);
    const diam = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lepas = () => {};
    const pasang = () => {
      lepas();
      lepas = mq.matches ? modeKipas(ul, tengah, diam, setAktif, pilihRef) : modeGeser(ul, mulaiTengah ? tengah : 0, diam, setAktif, pilihRef);
    };
    pasang();
    mq.addEventListener("change", pasang);
    return () => {
      mq.removeEventListener("change", pasang);
      lepas();
    };
  }, [tengah, mulaiTengah]);

  function klik(e: MouseEvent<HTMLAnchorElement>, i: number) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // poster di belakang: klik pertama membawanya ke depan (Enter dari keyboard selalu membuka)
    if (i !== aktif && e.detail > 0) {
      e.preventDefault();
      pilihRef.current(i);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();
    const { href, warna, judul } = daftar[i];
    const { top, left, right, bottom } = e.currentTarget.getBoundingClientRect();
    const buka = new CustomEvent("catatku:buka", {
      cancelable: true,
      detail: { href, warna, judul, rect: { top, left, right, bottom } },
    });
    // tanpa tirai transisi yang menangkap, langsung pindah halaman
    if (window.dispatchEvent(buka)) router.push(href);
  }

  function tombol(e: KeyboardEvent) {
    const geser = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!geser) return;
    e.preventDefault();
    const i = Math.min(daftar.length - 1, Math.max(0, aktif + geser));
    pilihRef.current(i);
    setAktif(i);
    ulRef.current?.querySelectorAll<HTMLElement>("a")[i]?.focus({ preventScroll: true });
  }

  return (
    <ul ref={ulRef} role="list" aria-label={label} className="kipas" onKeyDown={tombol}>
      {daftar.map((d, i) => {
        const { x, putar, z, tampak } = posisiKipas(i - tengah);
        const awal = { "--x": x, "--z": z, "--tampak": tampak, "--jauh": Math.abs(i - tengah) } as CSSProperties;
        return (
          <li key={d.href} data-aktif={i === aktif || undefined} style={awal}>
            <Link
              href={d.href}
              draggable={false}
              tabIndex={i === aktif ? 0 : -1}
              onClick={(e) => klik(e, i)}
              className="kipas-poster"
              style={{ "--putar": `${putar}deg` } as CSSProperties}
              aria-label={d.label}
            >
              {d.poster}
            </Link>
            <p aria-hidden className="kipas-ket">
              <span className="min-w-0">
                <span className="line-clamp-1 font-semibold text-kertas">{d.judul}</span>
                <span className="mt-0.5 line-clamp-1 text-kertas-soft/80">{d.sub}</span>
              </span>
              <ArrowUpRight size={18} className="shrink-0 text-lampu" />
            </p>
          </li>
        );
      })}
    </ul>
  );
}

type Pilih = { current: (i: number) => void };

function modeKipas(
  ul: HTMLUListElement,
  tengah: number,
  diam: MediaQueryList,
  setAktif: (i: number) => void,
  pilihRef: Pilih,
) {
  const n = ul.children.length;
  const kartu = [...ul.children].map((li) => {
    const el = li as HTMLElement;
    const a = el.querySelector<HTMLElement>("a")!;
    const poster = a.querySelector<HTMLElement>(".poster")!;
    // kertas melengkung = salinan poster yang dipotong jadi lajur tegak
    const wadah = document.createElement("span");
    wadah.className = "kipas-lajur";
    wadah.setAttribute("aria-hidden", "true");
    const lajur = Array.from({ length: LAJUR }, (_, i) => {
      const s = document.createElement("span");
      s.style.setProperty("--l", String(i));
      s.append(poster.cloneNode(true));
      wadah.append(s);
      return s;
    });
    a.append(wadah);
    return { el, a, wadah, lajur, x: 0, lengkung: 0, laju: 0 };
  });
  ul.dataset.siap = "";

  let lebar = 0;
  let cur = tengah;
  let geser = 0;
  let tujuan = tengah;
  let geserTujuan = 0;
  let terpilih = tengah;
  let raf = 0;
  let lalu = 0;
  let baru = true;

  function gambar(waktu: number) {
    const dt = Math.min(0.05, Math.max(0.001, (waktu - lalu) / 1000));
    lalu = waktu;
    const dekati = diam.matches ? 1 : 1 - Math.exp(-dt / 0.16);
    cur += (tujuan - cur) * dekati;
    geser += (geserTujuan - geser) * dekati;
    let tenang = Math.abs(tujuan - cur) < 0.001 && Math.abs(geserTujuan - geser) < 0.1;
    if (tenang) {
      cur = tujuan;
      geser = geserTujuan;
    }
    kartu.forEach((k, i) => {
      const p = posisiKipas(i - cur);
      const x = p.x * lebar + geser;
      const kecepatan = baru ? 0 : (x - k.x) / dt;
      k.x = x;
      k.el.style.transform = `translateX(${x.toFixed(2)}px)`;
      k.el.style.zIndex = String(p.z);
      k.el.style.opacity = String(p.tampak);
      k.el.style.visibility = p.tampak ? "visible" : "hidden";
      k.a.style.transform = `perspective(1000px) rotateY(${p.putar.toFixed(2)}deg)`;
      if (!p.tampak) return;
      // pegas: makin cepat bergeser makin melengkung, lalu membal kembali
      const dorong = diam.matches ? 0 : Math.max(-0.7, Math.min(0.7, -kecepatan * 0.0009));
      const target = 0.05 + (0.15 * Math.abs(p.putar)) / 44 + dorong;
      if (diam.matches || baru) {
        k.lengkung = target;
        k.laju = 0;
      } else {
        k.laju += (90 * (target - k.lengkung) - 9 * k.laju) * dt;
        k.lengkung += k.laju * dt;
        if (Math.abs(target - k.lengkung) > 0.002 || Math.abs(k.laju) > 0.01) tenang = false;
      }
      k.lajur.forEach((s, j) => {
        const l = lajurLengkung(j, LAJUR, lebar, k.lengkung);
        s.style.transform = `translate3d(${l.x.toFixed(2)}px,0,${l.z.toFixed(2)}px) rotateY(${l.sudut.toFixed(4)}rad)`;
      });
    });
    baru = false;
    raf = tenang ? 0 : requestAnimationFrame(gambar);
  }
  function jalan() {
    if (raf) return;
    lalu = performance.now();
    raf = requestAnimationFrame(gambar);
  }

  function pilih(i: number, g: number) {
    tujuan = i;
    geserTujuan = g;
    if (i !== terpilih) {
      terpilih = i;
      setAktif(i);
      sfx("flick");
    }
    jalan();
  }
  pilihRef.current = (i) => pilih(i, 0);

  const kursor = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const r = ul.getBoundingClientRect();
    const h = pilihDariKursor(e.clientX - r.left, r.width, lebar, n, tujuan);
    if (h.indeks !== tujuan || h.geser !== geserTujuan) pilih(h.indeks, h.geser);
  };
  const ukur = new ResizeObserver(() => {
    const w = kartu[0]?.el.offsetWidth ?? 0;
    if (!w || w === lebar) return;
    lebar = w;
    baru = true; // ukuran berubah: langsung ke tempatnya, jangan dianggap gerakan
    jalan();
  });
  ukur.observe(ul);
  ul.addEventListener("pointermove", kursor);

  return () => {
    cancelAnimationFrame(raf);
    ukur.disconnect();
    ul.removeEventListener("pointermove", kursor);
    delete ul.dataset.siap;
    for (const k of kartu) {
      k.wadah.remove();
      k.a.style.transform = "";
      for (const s of ["transform", "z-index", "opacity", "visibility"]) k.el.style.removeProperty(s);
    }
    setAktif(tengah);
  };
}

function modeGeser(ul: HTMLUListElement, mulai: number, diam: MediaQueryList, setAktif: (i: number) => void, pilihRef: Pilih) {
  const kartu = [...ul.children] as HTMLElement[];
  let raf = 0;
  function gambar() {
    raf = 0;
    const r = ul.getBoundingClientRect();
    if (!r.width) return;
    const pusat = r.left + r.width / 2;
    let dekat = 0;
    let jarak = Infinity;
    const d = kartu.map((el, i) => {
      const k = el.getBoundingClientRect();
      const v = (k.left + k.width / 2 - pusat) / k.width;
      if (Math.abs(v) < jarak) {
        jarak = Math.abs(v);
        dekat = i;
      }
      return v;
    });
    kartu.forEach((el, i) => {
      const v = Math.max(-1.5, Math.min(1.5, d[i]));
      const a = el.querySelector<HTMLElement>("a")!;
      a.style.transform = diam.matches
        ? ""
        : `perspective(900px) rotateY(${(-28 * v).toFixed(2)}deg) scale(${(1 - 0.14 * Math.min(1, Math.abs(v))).toFixed(3)})`;
      el.style.zIndex = String(10 - Math.round(Math.min(1, Math.abs(v)) * 5));
    });
    setAktif(dekat);
  }
  const jadwal = () => {
    raf ||= requestAnimationFrame(gambar);
  };
  const keTengah = (i: number, behavior: ScrollBehavior) => {
    const el = kartu[i];
    if (el) ul.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - ul.clientWidth / 2, behavior });
  };
  pilihRef.current = (i) => keTengah(i, diam.matches ? "auto" : "smooth");
  if (ul.scrollLeft === 0) keTengah(mulai, "instant");
  jadwal();
  ul.addEventListener("scroll", jadwal, { passive: true });
  const ukur = new ResizeObserver(jadwal);
  ukur.observe(ul);
  return () => {
    cancelAnimationFrame(raf);
    ukur.disconnect();
    ul.removeEventListener("scroll", jadwal);
    for (const el of kartu) {
      el.style.removeProperty("z-index");
      el.querySelector<HTMLElement>("a")!.style.transform = "";
    }
  };
}

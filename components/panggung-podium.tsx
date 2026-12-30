"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Balok podium naik satu kali, saat pertama kali cukup terlihat di layar. */
export function PanggungPodium({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([isi]) => {
        if (!isi.isIntersecting) return;
        el.dataset.tampil = "";
        io.disconnect();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <ol ref={ref} className="podium">
      {children}
    </ol>
  );
}

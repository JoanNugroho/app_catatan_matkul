"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { formatUkuran } from "@/lib/format";
import { ambilBerkas, type GagalBerkas } from "@/lib/pratinjau";
import type { TipeBerkas } from "@/lib/validasi";
import { TeksGagal } from "./penampil-berkas";

function simpan(blob: Blob, nama: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000); // Safari masih membacanya sesaat setelah diklik
}

/** Unduh berkas asli (SKPL-F-13). Tanpa JavaScript, tautannya tetap mengunduh lewat peramban. */
export function TombolUnduh({ id, tipe, ukuran, saran }: { id: string; tipe: TipeBerkas; ukuran: number; saran: string }) {
  const router = useRouter();
  const [diterima, setDiterima] = useState<number | null>(null); // null = tidak sedang mengunduh
  const [hasil, setHasil] = useState<"selesai" | GagalBerkas | null>(null);
  const sibuk = diterima !== null;
  const url = `/api/catatan/${id}/unduh`;

  async function unduh(e: React.MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // sengaja dibuka di tab baru
    e.preventDefault();
    if (sibuk) return;
    setHasil(null);
    setDiterima(0);
    const h = await ambilBerkas(url, { onProgres: setDiterima });
    setDiterima(null);
    if (!h.ok) return setHasil(h);
    simpan(h.blob, h.nama || `catatan.${tipe}`);
    setHasil("selesai");
    router.refresh(); // jumlah unduhannya dihitung server
  }

  return (
    <div>
      <a
        href={url}
        download
        onClick={unduh}
        aria-disabled={sibuk}
        className="flex h-11 items-center justify-center gap-2 rounded-[3px] bg-ink px-5 text-sm font-semibold whitespace-nowrap text-white hover:bg-lampu hover:text-malam aria-disabled:opacity-60"
      >
        <DownloadSimple size={18} weight="bold" aria-hidden />
        {sibuk ? `Mengunduh… ${ukuran ? Math.floor((diterima / ukuran) * 100) : 0}%` : `Unduh ${tipe.toUpperCase()} · ${formatUkuran(ukuran)}`}
      </a>
      <p role="status" className="sr-only">
        {sibuk ? "Berkas sedang diunduh." : hasil === "selesai" ? "Berkas selesai diunduh." : ""}
      </p>
      {hasil && hasil !== "selesai" && (
        <p role="alert" className="mt-2.5 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          <TeksGagal gagal={hasil} ulangi="Unduh" saran={saran} />
        </p>
      )}
    </div>
  );
}

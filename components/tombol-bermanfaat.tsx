"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart } from "@phosphor-icons/react/dist/ssr";
import { formatAngka } from "@/lib/format";
import { urlMasuk } from "@/lib/lanjut";
import { api } from "./data-klien";

const gaya =
  "inline-flex h-11 items-center justify-center gap-2 rounded-[3px] border px-5 text-sm font-semibold whitespace-nowrap transition-colors";

/** Beri atau batalkan tanda "bermanfaat" (SKPL-F-14, AB-07). Tamu diarahkan masuk dulu (AB-06). */
export function TombolBermanfaat({
  id,
  jumlah,
  sudah,
  masuk,
}: {
  id: string;
  jumlah: number;
  sudah: boolean;
  masuk: boolean;
}) {
  const router = useRouter();
  const [nilai, setNilai] = useState({ jumlah, sudah });
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState("");

  // angka dari server yang lebih baru menggantikan yang tersimpan di sini
  const [dariServer, setDariServer] = useState({ jumlah, sudah });
  if (dariServer.jumlah !== jumlah || dariServer.sudah !== sudah) {
    setDariServer({ jumlah, sudah });
    setNilai({ jumlah, sudah });
  }

  if (!masuk) {
    return (
      <Link href={urlMasuk(`/catatan/${id}`)} className={`${gaya} border-line bg-lembar hover:border-ink`}>
        <Heart size={18} aria-hidden /> Masuk untuk menilai
      </Link>
    );
  }

  async function ubah() {
    if (proses) return;
    setProses(true);
    setGalat("");
    try {
      const r = await api(`/api/catatan/${id}/rating`, nilai.sudah ? "DELETE" : "POST");
      setNilai({ jumlah: r.jumlahRating, sudah: r.sudahRating });
      router.refresh();
    } catch (e) {
      // 409: sudah dinilai dari tab lain, jadi cukup samakan tampilannya
      if ((e as { status?: number }).status === 409) router.refresh();
      else setGalat((e as Error).message);
    }
    setProses(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={ubah}
        aria-pressed={nilai.sudah}
        aria-disabled={proses}
        className={`${gaya} w-full ${
          nilai.sudah ? "border-[#c43a28] bg-[#fde9e5] text-[#a6321f]" : "border-line bg-lembar hover:border-ink"
        }`}
      >
        <Heart size={18} weight={nilai.sudah ? "fill" : "regular"} aria-hidden className="text-[#c43a28]" />
        Bermanfaat
        <span className="tabular-nums">{formatAngka(nilai.jumlah)}</span>
      </button>
      {galat && (
        <p role="alert" className="mt-2 max-w-xs text-sm text-danger">
          {galat}
        </p>
      )}
    </div>
  );
}

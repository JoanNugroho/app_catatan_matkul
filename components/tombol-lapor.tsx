"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Flag } from "@phosphor-icons/react/dist/ssr";
import { urlMasuk } from "@/lib/lanjut";
import { KATEGORI_LAPORAN } from "@/lib/validasi";
import { api, type Galat } from "./data-klien";

export const LABEL_KATEGORI: Record<(typeof KATEGORI_LAPORAN)[number], string> = {
  hak_cipta: "Pelanggaran hak cipta",
  buatan_ai: "Buatan AI",
  tidak_pantas: "Konten tidak pantas",
  salah_kategori: "Salah mata kuliah atau semester",
  berkas_rusak: "Berkas rusak atau tidak terbaca",
  lainnya: "Lainnya",
};

const kartu = "rounded-[24px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.05)]";
const pemicuGaya = "flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-[#c43a28]";

/** Laporkan catatan (SKPL-F-15). Tamu diminta masuk sebelum mengisi apa pun (AB-06). */
export function TombolLapor({ catatan, masuk }: { catatan: string; masuk: boolean }) {
  const [buka, setBuka] = useState(false);
  const [kategori, setKategori] = useState("");
  const [proses, setProses] = useState(false);
  const [terkirim, setTerkirim] = useState(false);
  const [galat, setGalat] = useState<{ teks: string; sesiHabis: boolean } | null>(null);
  const pemicu = useRef<HTMLButtonElement>(null);
  const kembalikanFokus = useRef(false);

  useEffect(() => {
    if (buka || !kembalikanFokus.current) return;
    kembalikanFokus.current = false;
    pemicu.current?.focus();
  }, [buka]);

  function tutup() {
    kembalikanFokus.current = true;
    setBuka(false);
    setGalat(null);
  }

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (proses) return;
    const isian = Object.fromEntries(new FormData(e.currentTarget));
    setProses(true);
    setGalat(null);
    try {
      await api("/api/laporan", "POST", { ...isian, catatan });
      tutup();
      setTerkirim(true);
    } catch (err) {
      const { message, status, galat: perIsian } = err as Error & { status?: number; galat?: Galat };
      setGalat({ teks: perIsian ? Object.values(perIsian).join(" ") : message, sesiHabis: status === 401 });
    }
    setProses(false);
  }

  if (!masuk) {
    return (
      <div className={kartu}>
        <Link href={urlMasuk(`/catatan/${catatan}`)} className={pemicuGaya}>
          <Flag aria-hidden /> Masuk untuk melaporkan catatan ini
        </Link>
      </div>
    );
  }

  return (
    <div className={kartu}>
      {buka ? (
        <form onSubmit={kirim} onKeyDown={(e) => e.key === "Escape" && !proses && tutup()} className="space-y-3">
          <h2 className="font-bold">Laporkan catatan</h2>
          <div>
            <label htmlFor="kategori" className="text-sm font-semibold">
              Alasan
            </label>
            <select
              id="kategori"
              name="kategori"
              required
              autoFocus
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-isian bg-white px-3 text-sm outline-none focus:border-ink"
            >
              <option value="" disabled>
                Pilih alasan
              </option>
              {KATEGORI_LAPORAN.map((k) => (
                <option key={k} value={k}>
                  {LABEL_KATEGORI[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="keterangan" className="text-sm font-semibold">
              Keterangan <span className="font-normal text-muted">({kategori === "lainnya" ? "wajib" : "opsional"})</span>
            </label>
            <textarea
              id="keterangan"
              name="keterangan"
              rows={3}
              required={kategori === "lainnya"}
              maxLength={300}
              className="mt-1.5 w-full rounded-xl border border-isian bg-white px-3 py-2 text-sm outline-none focus:border-ink"
            />
          </div>
          {galat && (
            <p role="alert" className="text-sm text-danger">
              {galat.sesiHabis ? (
                <>
                  Sesimu sudah berakhir.{" "}
                  <Link href="/masuk" target="_blank" className="font-semibold underline">
                    Masuk lagi di tab baru
                  </Link>
                  , lalu tekan Kirim laporan.
                </>
              ) : (
                galat.teks
              )}
            </p>
          )}
          <div className="flex gap-2">
            {/* tidak memakai `disabled`, supaya fokus papan ketik tetap di tombol ini selama mengirim */}
            <button
              type="submit"
              aria-disabled={proses}
              className="h-9 rounded-full bg-ink px-4 text-sm font-semibold text-white aria-disabled:opacity-60"
            >
              {proses ? "Mengirim…" : "Kirim laporan"}
            </button>
            <button
              type="button"
              disabled={proses}
              onClick={tutup}
              className="h-9 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-60"
            >
              Batal
            </button>
          </div>
        </form>
      ) : (
        <button
          ref={pemicu}
          type="button"
          onClick={() => {
            setBuka(true);
            setKategori("");
            setTerkirim(false);
          }}
          className={pemicuGaya}
        >
          <Flag aria-hidden /> Laporkan catatan ini
        </button>
      )}
      {terkirim && (
        <p role="status" className="mt-3 text-sm text-ink-soft">
          Terima kasih, laporan sudah dikirim ke admin.
        </p>
      )}
    </div>
  );
}

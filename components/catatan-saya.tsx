"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DownloadSimple, Heart } from "@phosphor-icons/react/dist/ssr";
import { formatAngka } from "@/lib/format";
import { STATUS_CATATAN } from "@/lib/validasi";
import { palet, type Warna } from "@/lib/warna";
import { DaftarBerhalaman } from "./daftar-berhalaman";
import { api, GagalMuat, KotakPesan, useData, type Aksi } from "./data-klien";
import { EmptyState } from "./empty-state";
import { Kerangka } from "./kerangka";
import { StatusPill } from "./ui";

type Status = Exclude<(typeof STATUS_CATATAN)[number], "Dihapus">;
type Baris = {
  id: string;
  judul: string;
  pertemuan: number;
  status: Status;
  alasan: string | null;
  jumlahUnduhan: number;
  jumlahRating: number;
  diperbarui: string;
  matkul: { nama: string; warna: Warna };
};
type Hasil = { data: Baris[]; halaman: number; total: number; totalHalaman: number };

const SARINGAN: ("" | Status)[] = ["", "Menunggu", "Disetujui", "Ditolak", "Disembunyikan"];
const tombol =
  "inline-flex h-9 items-center rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-ink";

/** Daftar catatan sendiri beserta status, ubah, dan hapus (SKPL-F-07, UI-07). */
export function CatatanSaya() {
  const [status, setStatus] = useState<"" | Status>("");
  const [halaman, setHalaman] = useState(1);
  const q = useData<Hasil>(`/api/catatan/saya?halaman=${halaman}${status ? `&status=${status}` : ""}`);

  // catatan terakhir di halaman ini baru saja dihapus
  if (q.data && q.data.halaman === halaman && halaman > q.data.totalHalaman) setHalaman(q.data.totalHalaman);

  return (
    <div>
      <div role="group" aria-label="Saring status" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {SARINGAN.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => {
              setStatus(s);
              setHalaman(1);
            }}
            className={`h-9 shrink-0 rounded-full px-4 text-sm font-medium ${
              status === s
                ? "bg-ink text-white"
                : "bg-white text-ink-soft shadow-[0_1px_2px_rgba(0,0,0,.06)] hover:text-ink"
            }`}
          >
            {s || "Semua"}
          </button>
        ))}
      </div>

      <div className="mt-5">
        <KotakPesan pesan={q.pesan} />
        {q.gagal && !q.data ? (
          <GagalMuat pesan={q.gagal} muat={q.muat} />
        ) : !q.data ? (
          <div role="status" className="space-y-3">
            <span className="sr-only">Memuat catatanmu…</span>
            <Kerangka jumlah={3} className="h-[132px] bg-white" />
          </div>
        ) : q.data.data.length ? (
          <DaftarBerhalaman halaman={halaman} total={q.data.totalHalaman} onPilih={setHalaman}>
            <ul className="space-y-3">
              {q.data.data.map((c) => (
                <Kartu key={c.id} c={c} aksi={q.aksi} />
              ))}
            </ul>
          </DaftarBerhalaman>
        ) : (
          <EmptyState
            judul={status ? `Tidak ada catatan ${status.toLowerCase()}` : "Belum ada catatan"}
            teks={
              status
                ? "Pilih status lain untuk melihat catatanmu yang lain."
                : "Catatan yang kamu unggah muncul di sini beserta statusnya."
            }
          />
        )}
      </div>
    </div>
  );
}

function Kartu({ c, aksi }: { c: Baris; aksi: Aksi }) {
  const [hapus, setHapus] = useState<"" | "tanya" | "proses">("");
  const tombolHapus = useRef<HTMLButtonElement>(null);
  const kembalikanFokus = useRef(false);
  useEffect(() => {
    if (hapus || !kembalikanFokus.current) return;
    kembalikanFokus.current = false;
    tombolHapus.current?.focus();
  }, [hapus]);

  function tutupKonfirmasi() {
    kembalikanFokus.current = true;
    setHapus("");
  }

  return (
    <li
      onKeyDown={(e) => e.key === "Escape" && hapus === "tanya" && tutupKonfirmasi()}
      className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.05)]"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <StatusPill status={c.status} />
        <span className="font-semibold" style={{ color: palet(c.matkul.warna).dark }}>
          {c.matkul.nama}
        </span>
        <span className="text-ink-soft">Pertemuan {c.pertemuan}</span>
      </div>
      <h2 className="mt-2 text-base leading-snug font-bold [overflow-wrap:anywhere]">
        <Link href={`/catatan/${c.id}`} className="hover:underline">
          {c.judul}
        </Link>
      </h2>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span>
          Diperbarui{" "}
          {new Date(c.diperbarui).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
        </span>
        <span className="flex items-center gap-1">
          <Heart aria-hidden weight="fill" className="text-[#e5483b]" /> {formatAngka(c.jumlahRating)} bermanfaat
        </span>
        <span className="flex items-center gap-1">
          <DownloadSimple aria-hidden /> {formatAngka(c.jumlahUnduhan)} unduhan
        </span>
      </p>
      {c.alasan && (
        <p className="mt-3 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger [overflow-wrap:anywhere]">
          <span className="font-semibold">Alasan:</span> {c.alasan}
          {c.status === "Ditolak" && " Perbaiki berkasnya lewat Ubah, lalu catatanmu ditinjau lagi."}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {hapus ? (
          <>
            <p role="alert" className="w-full text-sm text-ink-soft sm:mr-auto sm:w-auto">
              Hapus catatan ini? Tidak bisa dikembalikan.
            </p>
            <button
              type="button"
              autoFocus
              disabled={hapus === "proses"}
              onClick={async () => {
                setHapus("proses");
                const ok = await aksi(() => api(`/api/catatan/${c.id}`, "DELETE"), `“${c.judul}” dihapus.`);
                if (!ok) tutupKonfirmasi();
              }}
              className="h-9 rounded-full bg-danger px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              {hapus === "proses" ? "Menghapus…" : "Ya, Hapus"}
            </button>
            <button type="button" disabled={hapus === "proses"} onClick={tutupKonfirmasi} className={tombol}>
              Batal
            </button>
          </>
        ) : (
          <>
            <Link href={`/catatan/${c.id}/ubah`} aria-label={`Ubah ${c.judul}`} className={tombol}>
              Ubah
            </Link>
            <button
              ref={tombolHapus}
              type="button"
              onClick={() => setHapus("tanya")}
              aria-label={`Hapus ${c.judul}`}
              className={`${tombol} text-danger hover:border-danger`}
            >
              Hapus
            </button>
          </>
        )}
      </div>
    </li>
  );
}

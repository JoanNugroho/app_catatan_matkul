"use client";

import Link from "next/link";
import { CheckCircle, EyeSlash, Flag, Medal, Trash, XCircle } from "@phosphor-icons/react/dist/ssr";
import type { JENIS_NOTIFIKASI } from "@/lib/validasi";
import { AKUN_UBAH, api, GagalMuat, KotakPesan, useData } from "./data-klien";
import { EmptyState } from "./empty-state";
import { Kerangka } from "./kerangka";

type Jenis = (typeof JENIS_NOTIFIKASI)[number];
type Notifikasi = {
  id: number;
  jenis: Jenis;
  pesan: string;
  catatan: string | null;
  sudahDibaca: boolean;
  dibuat: string;
};

const IKON: Record<Jenis, [typeof Flag, string]> = {
  disetujui: [CheckCircle, "bg-ok-soft text-ok"],
  dipulihkan: [CheckCircle, "bg-ok-soft text-ok"],
  ditolak: [XCircle, "bg-danger-soft text-danger"],
  disembunyikan: [EyeSlash, "bg-danger-soft text-danger"],
  dihapus: [Trash, "bg-danger-soft text-danger"],
  laporan_selesai: [Flag, "bg-canvas text-ink-soft"],
  badge: [Medal, "bg-[#fdf0dc] text-[#94600f]"],
};

/** Yang dituju saat notifikasinya dibuka. Catatan yang dihapus atau dilaporkan bisa jadi sudah tidak terbuka untuk penerimanya. */
function tujuan(n: Notifikasi, username: string) {
  if (n.jenis === "badge") return { href: `/profil/${username}`, label: "Lihat badge" };
  if (n.jenis === "ditolak" && n.catatan) return { href: `/catatan/${n.catatan}/ubah`, label: "Perbaiki catatan" };
  if (n.catatan && n.jenis !== "dihapus" && n.jenis !== "laporan_selesai") {
    return { href: `/catatan/${n.catatan}`, label: "Buka catatan" };
  }
}

/** Daftar pemberitahuan status catatan dan laporan (SKPL-F-20, UI-09). */
export function DaftarNotifikasi({ username }: { username: string }) {
  const q = useData<{ belumDibaca: number; daftar: Notifikasi[] }>("/api/notifikasi");

  const tandai = async (id?: number) => {
    if (
      await q.aksi(() => api(`/api/notifikasi${id ? `/${id}` : ""}`, "PATCH"), id ? "" : "Semua sudah ditandai dibaca.")
    ) {
      window.dispatchEvent(new Event(AKUN_UBAH)); // angka di navbar
    }
  };

  if (q.gagal && !q.data) return <GagalMuat pesan={q.gagal} muat={q.muat} />;
  if (!q.data) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Memuat notifikasi…</span>
        <Kerangka jumlah={4} className="h-[84px] bg-white" />
      </div>
    );
  }
  const { belumDibaca, daftar } = q.data;
  if (!daftar.length) {
    return (
      <EmptyState
        judul="Belum ada notifikasi"
        teks="Kabar soal catatan yang kamu unggah atau laporkan muncul di sini."
      />
    );
  }
  return (
    <div>
      {q.pesan?.teks && <KotakPesan pesan={q.pesan} />}
      <div className="mb-4 flex min-h-9 items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">{belumDibaca ? `${belumDibaca} belum dibaca` : "Semua sudah dibaca"}</p>
        {belumDibaca > 0 && (
          <button
            type="button"
            onClick={() => tandai()}
            className="h-9 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-ink"
          >
            Tandai Semua Dibaca
          </button>
        )}
      </div>
      <ul className="space-y-2.5">
        {daftar.map((n) => {
          const [Icon, warna] = IKON[n.jenis];
          const ke = tujuan(n, username);
          return (
            <li
              key={n.id}
              className={`flex gap-3.5 rounded-2xl p-4 shadow-[0_1px_2px_rgba(0,0,0,.05)] ${n.sudahDibaca ? "bg-white/60" : "bg-white"}`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-full ${warna}`}>
                <Icon size={20} weight="fill" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm leading-relaxed [overflow-wrap:anywhere] ${n.sudahDibaca ? "text-ink-soft" : "font-medium"}`}
                >
                  {!n.sudahDibaca && <span className="sr-only">Belum dibaca: </span>}
                  {n.pesan}
                </p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                  <time dateTime={n.dibuat}>
                    {new Date(n.dibuat).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                  </time>
                  {ke && (
                    <Link
                      href={ke.href}
                      onClick={() => !n.sudahDibaca && tandai(n.id)}
                      className="font-semibold text-ink underline underline-offset-2"
                    >
                      {ke.label}
                    </Link>
                  )}
                  {!n.sudahDibaca && (
                    <button
                      type="button"
                      onClick={() => tandai(n.id)}
                      className="font-semibold text-ink underline underline-offset-2"
                    >
                      Tandai dibaca
                    </button>
                  )}
                </p>
              </div>
              {!n.sudahDibaca && <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full bg-[#e5483b]" />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

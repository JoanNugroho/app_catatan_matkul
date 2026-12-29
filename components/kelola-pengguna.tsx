"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/ssr";
import { labelProdi } from "@/lib/format";
import { DaftarBerhalaman } from "./daftar-berhalaman";
import { api, GagalMuat, PesanMengambang, useData, type Aksi } from "./data-klien";
import { EmptyState } from "./empty-state";
import { Bagian } from "./panel-admin";

type Pengguna = {
  id: number;
  username: string;
  nama: string;
  email: string;
  emailTerverifikasi: boolean;
  prodi: string;
  angkatan: number | null;
  peran: "mahasiswa" | "admin";
  aktif: boolean;
};
type Hasil = { total: number; perHalaman: number; daftar: Pengguna[] };

const pil = "inline-flex h-6 items-center rounded-[3px] px-2.5 text-[11px] font-semibold";
const tombol =
  "h-9 rounded-[3px] border border-line bg-lembar px-4 text-xs font-semibold transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-45";

/** Cari, aktifkan atau nonaktifkan akun, dan atur peran admin (SKPL-F-18, UI-12). */
export function KelolaPengguna() {
  const [ketikan, setKetikan] = useState("");
  const [cari, setCari] = useState({ kata: "", halaman: 1 });
  const q = useData<Hasil>(`/api/pengguna?cari=${encodeURIComponent(cari.kata)}&halaman=${cari.halaman}`);
  const { data: saya } = useData<{ username: string } | null>("/api/auth/saya");

  useEffect(() => {
    const tunda = setTimeout(
      () => setCari((c) => (c.kata === ketikan.trim() ? c : { kata: ketikan.trim(), halaman: 1 })),
      300,
    );
    return () => clearTimeout(tunda);
  }, [ketikan]);

  return (
    <Bagian judul={`Daftar pengguna${q.data ? ` (${q.data.total})` : ""}`}>
      <div className="relative mb-5 max-w-md">
        <label htmlFor="cari-pengguna" className="sr-only">
          Cari pengguna
        </label>
        <MagnifyingGlass
          aria-hidden
          size={16}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
        />
        <input
          id="cari-pengguna"
          type="search"
          value={ketikan}
          onChange={(e) => setKetikan(e.target.value)}
          placeholder="Nama, username, atau email"
          className="h-11 w-full rounded-[3px] border border-isian bg-lembar pr-4 pl-11 text-base outline-none focus:border-ink sm:text-sm"
        />
      </div>
      <PesanMengambang pesan={q.pesan} tutup={q.tutupPesan} />
      {q.gagal && !q.data ? (
        <GagalMuat pesan={q.gagal} muat={q.muat} />
      ) : !q.data ? (
        <div role="status" className="h-64 animate-pulse rounded-[4px] bg-chip">
          <span className="sr-only">Memuat pengguna…</span>
        </div>
      ) : q.data.daftar.length ? (
        <DaftarBerhalaman
          halaman={cari.halaman}
          total={Math.ceil(q.data.total / q.data.perHalaman)}
          onPilih={(halaman) => setCari((c) => ({ ...c, halaman }))}
          className="scroll-mt-4"
        >
          <ul className="divide-y divide-line border-y border-line">
            {q.data.daftar.map((u) => (
              <Baris key={u.id} u={u} sendiri={u.username === saya?.username} aksi={q.aksi} />
            ))}
          </ul>
        </DaftarBerhalaman>
      ) : (
        <EmptyState
          judul="Tidak ada pengguna yang cocok"
          teks="Periksa ejaannya, atau cari dengan sebagian nama atau emailnya."
        />
      )}
    </Bagian>
  );
}

function Baris({ u, sendiri, aksi }: { u: Pengguna; sendiri: boolean; aksi: Aksi }) {
  const [proses, setProses] = useState(false);
  async function atur(tanya: string, isi: Partial<Pick<Pengguna, "aktif" | "peran">>, ok: string) {
    if (!confirm(tanya)) return;
    setProses(true);
    await aksi(() => api(`/api/pengguna/${u.username}`, "PATCH", isi), ok);
    setProses(false);
  }
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <div className="min-w-0 flex-1 basis-64 [overflow-wrap:anywhere]">
        <p className="flex flex-wrap items-center gap-1.5">
          <Link href={`/profil/${u.username}`} className="text-sm font-semibold hover:underline">
            {u.nama}
          </Link>
          {u.peran === "admin" && <span className={`${pil} bg-ink text-white`}>Admin</span>}
          {!u.aktif && <span className={`${pil} bg-danger-soft text-danger`}>Nonaktif</span>}
          {!u.emailTerverifikasi && <span className={`${pil} bg-chip text-ink-soft`}>Email belum terverifikasi</span>}
        </p>
        <p className="mt-0.5 text-xs text-ink-soft [overflow-wrap:anywhere]">
          {[`@${u.username}`, u.email, labelProdi({ prodi: u.prodi, angkatan: u.angkatan ?? 0 })]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {sendiri ? (
        <p className="text-xs text-ink-soft">Ini akunmu. Hanya admin lain yang bisa mengubahnya.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={proses || (!u.aktif && u.peran !== "admin")}
            title={!u.aktif && u.peran !== "admin" ? "Aktifkan akunnya dulu" : undefined}
            onClick={() =>
              u.peran === "admin"
                ? atur(`Cabut peran admin dari ${u.nama}?`, { peran: "mahasiswa" }, `${u.nama} bukan admin lagi.`)
                : atur(
                    `Jadikan ${u.nama} admin? Admin bisa memoderasi catatan dan mengatur semua pengguna.`,
                    { peran: "admin" },
                    `${u.nama} sekarang admin.`,
                  )
            }
            className={tombol}
          >
            {u.peran === "admin" ? "Cabut Admin" : "Jadikan Admin"}
          </button>
          <button
            type="button"
            disabled={proses}
            onClick={() =>
              u.aktif
                ? atur(
                    `Nonaktifkan akun ${u.nama}? Akun ini langsung dikeluarkan dan tidak bisa masuk sampai diaktifkan lagi.`,
                    { aktif: false },
                    `Akun ${u.nama} dinonaktifkan.`,
                  )
                : atur(`Aktifkan lagi akun ${u.nama}?`, { aktif: true }, `Akun ${u.nama} aktif lagi.`)
            }
            className={`${tombol} ${u.aktif ? "text-danger hover:border-danger" : ""}`}
          >
            {u.aktif ? "Nonaktifkan" : "Aktifkan"}
          </button>
        </div>
      )}
    </li>
  );
}

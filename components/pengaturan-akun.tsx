"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { profilSaya } from "@/lib/profil";
import type { Warna } from "@/lib/warna";
import { Avatar } from "./avatar";
import { AKUN_UBAH, api, KotakPesan, type Galat, type Pesan } from "./data-klien";
import { KET_SANDI } from "./form-sandi";
import { gayaKartu, gayaTombol, gayaTombolBiasa, Isian } from "./formulir";

type Profil = Awaited<ReturnType<typeof profilSaya>>;

/** Ubah nama, prodi, angkatan, foto, dan sandi (SKPL-F-05, UI-08). */
export function PengaturanAkun({ awal, warna }: { awal: Profil; warna: Warna }) {
  return (
    <div className="space-y-6">
      <Foto awal={awal} warna={warna} />
      <DataDiri awal={awal} />
      <Sandi username={awal.username} />
      <p className="text-center text-sm">
        <Link href={`/profil/${awal.username}`} className="font-semibold underline underline-offset-4">
          Lihat profil publikmu
        </Link>
      </p>
    </div>
  );
}

/** Jalankan penyimpanan, lalu segarkan halaman dan navbar. */
function useSimpan() {
  const router = useRouter();
  const [pesan, setPesan] = useState<Pesan>(null);
  const [galat, setGalat] = useState<Galat>({});
  const [proses, setProses] = useState(false);
  async function simpan(aksi: () => Promise<unknown>, ok: string) {
    setProses(true);
    setPesan(null);
    setGalat({});
    try {
      await aksi();
      setPesan({ teks: ok, galat: false });
      window.dispatchEvent(new Event(AKUN_UBAH));
      router.refresh();
      return true;
    } catch (e) {
      setGalat((e as { galat?: Galat }).galat ?? {});
      setPesan({ teks: (e as Error).message, galat: true });
      return false;
    } finally {
      setProses(false);
    }
  }
  return { pesan, galat, proses, simpan };
}

const SISI_FOTO = 512;

/** Dipotong persegi dan dikecilkan di sini, jadi foto besar dari HP tidak perlu diperkecil sendiri dulu. */
async function siapkanFoto(file: File) {
  const gambar = await createImageBitmap(file).catch(() => {
    throw new Error("Foto ini tidak bisa dibaca. Pilih foto JPG atau PNG lain.");
  });
  const sisi = Math.min(gambar.width, gambar.height);
  const kanvas = document.createElement("canvas");
  kanvas.width = kanvas.height = SISI_FOTO;
  const ctx = kanvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // PNG transparan jadi JPG
  ctx.fillRect(0, 0, SISI_FOTO, SISI_FOTO);
  ctx.drawImage(gambar, (gambar.width - sisi) / 2, (gambar.height - sisi) / 2, sisi, sisi, 0, 0, SISI_FOTO, SISI_FOTO);
  gambar.close();
  return new Promise<Blob>((ya, tidak) =>
    kanvas.toBlob((b) => (b ? ya(b) : tidak(new Error("Foto gagal diproses. Coba foto lain."))), "image/jpeg", 0.88),
  );
}

function Foto({ awal, warna }: { awal: Profil; warna: Warna }) {
  const { pesan, proses, simpan } = useSimpan();
  const berkas = useRef<HTMLInputElement>(null);

  const unggah = (file: File) =>
    simpan(async () => {
      const res = await fetch("/api/profil/foto", { method: "PUT", body: await siapkanFoto(file) }).catch((e) => {
        throw e instanceof TypeError ? new Error("Koneksi terputus. Periksa internetmu, lalu coba lagi.") : e;
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.pesan ?? `Gagal (${res.status}). Coba lagi.`);
    }, "Foto profil diganti.");

  return (
    <section aria-labelledby="judul-foto" className={gayaKartu}>
      <h2 id="judul-foto" className="text-lg font-bold">
        Foto profil
      </h2>
      <div className="mt-4 flex flex-wrap items-center gap-5">
        <Avatar nama={awal.nama} warna={warna} foto={awal.foto} size="lg" />
        <div className="flex flex-wrap gap-2.5">
          <input
            ref={berkas}
            type="file"
            accept="image/jpeg,image/png"
            aria-label="Pilih foto profil"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const [file] = e.target.files ?? [];
              e.target.value = "";
              if (file) unggah(file);
            }}
          />
          <button type="button" disabled={proses} onClick={() => berkas.current?.click()} className={gayaTombolBiasa}>
            {proses ? "Menyimpan…" : awal.foto ? "Ganti Foto" : "Pilih Foto"}
          </button>
          {awal.foto && (
            <button
              type="button"
              disabled={proses}
              onClick={() => {
                if (confirm("Hapus foto profilmu?"))
                  simpan(() => api("/api/profil/foto", "DELETE"), "Foto profil dihapus.");
              }}
              className={`${gayaTombolBiasa} text-danger`}
            >
              Hapus Foto
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-xs text-ink-soft">JPG atau PNG. Bagian tengahnya dipotong jadi persegi.</p>
      <div className="mt-4 empty:hidden *:mb-0">{pesan && <KotakPesan pesan={pesan} />}</div>
    </section>
  );
}

function DataDiri({ awal }: { awal: Profil }) {
  const { pesan, galat, proses, simpan } = useSimpan();
  return (
    <form
      noValidate
      aria-labelledby="judul-data"
      className={`${gayaKartu} space-y-5`}
      onSubmit={(e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.currentTarget));
        simpan(() => api("/api/profil", "PATCH", data), "Data dirimu tersimpan.");
      }}
    >
      <h2 id="judul-data" className="text-lg font-bold">
        Data diri
      </h2>
      <Isian name="nama" label="Nama lengkap" autoComplete="name" defaultValue={awal.nama} galat={galat.nama} />
      <div className="grid gap-5 sm:grid-cols-[1fr_140px]">
        <Isian name="prodi" label="Program studi" autoComplete="off" defaultValue={awal.prodi} galat={galat.prodi} />
        <Isian
          name="angkatan"
          label="Angkatan"
          type="number"
          inputMode="numeric"
          autoComplete="off"
          placeholder="mis. 2024"
          defaultValue={awal.angkatan ?? ""}
          galat={galat.angkatan}
        />
      </div>
      <div className="text-sm">
        <p className="font-semibold">Email</p>
        <p className="mt-1 text-ink-soft [overflow-wrap:anywhere]">
          {awal.email}
          {awal.emailTerverifikasi ? (
            " (terverifikasi)"
          ) : !awal.wajibVerifikasi ? null : (
            <>
              {" "}
              (belum terverifikasi,{" "}
              <Link href="/verifikasi" className="font-semibold text-ink underline">
                verifikasi sekarang
              </Link>
              )
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-ink-soft">Hanya kamu dan admin yang bisa melihat emailmu.</p>
      </div>
      {pesan && <KotakPesan pesan={pesan} />}
      <button type="submit" disabled={proses} className={gayaTombol}>
        {proses ? "Menyimpan…" : "Simpan Data Diri"}
      </button>
    </form>
  );
}

function Sandi({ username }: { username: string }) {
  const { pesan, galat, proses, simpan } = useSimpan();
  const [beda, setBeda] = useState(false);
  return (
    <form
      noValidate
      aria-labelledby="judul-sandi"
      className={`${gayaKartu} space-y-5`}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const { sandiLama, password, ulang } = Object.fromEntries(new FormData(form));
        setBeda(password !== ulang);
        if (password !== ulang) return;
        const ok = await simpan(
          () => api("/api/profil/sandi", "POST", { sandiLama, password }),
          "Sandimu diganti. Perangkat lain sudah dikeluarkan.",
        );
        if (ok) form.reset();
      }}
    >
      <h2 id="judul-sandi" className="text-lg font-bold">
        Ganti sandi
      </h2>
      {/* supaya pengelola sandi tahu akun mana yang diperbarui */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <Isian
        name="sandiLama"
        label="Sandi sekarang"
        type="password"
        autoComplete="current-password"
        galat={galat.sandiLama}
      />
      <Isian
        name="password"
        label="Sandi baru"
        type="password"
        autoComplete="new-password"
        ket={KET_SANDI}
        galat={galat.password}
      />
      <Isian
        name="ulang"
        label="Ulangi sandi baru"
        type="password"
        autoComplete="new-password"
        galat={beda ? "Belum sama dengan sandi baru di atas." : undefined}
      />
      {pesan && <KotakPesan pesan={pesan} />}
      <button type="submit" disabled={proses} className={gayaTombol}>
        {proses ? "Menyimpan…" : "Ganti Sandi"}
      </button>
    </form>
  );
}

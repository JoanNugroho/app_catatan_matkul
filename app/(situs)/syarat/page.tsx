import type { Metadata } from "next";
import Link from "next/link";
import { VERSI_SK } from "@/lib/validasi";

export const metadata: Metadata = {
  title: "Syarat dan Ketentuan",
  description: "Aturan berbagi catatan di Camat: hak cipta, larangan konten buatan AI, dan larangan jual beli.",
};

/** Isinya mengikuti aturan SKPL bagian 7.3 dan 8. Kalau berubah, naikkan VERSI_SK di lib/validasi.ts. */
const BAGIAN: { judul: string; isi: string[] }[] = [
  {
    judul: "Catatan harus karyamu sendiri",
    isi: [
      "Unggah hanya catatan yang kamu tulis atau susun sendiri. Hak ciptanya tetap milikmu; dengan mengunggah, kamu mengizinkan Camat menampilkannya dan pengguna lain mengunduhnya untuk belajar.",
      "Jangan mengunggah salinan buku, slide dosen, soal ujian, atau materi lain yang hak ciptanya milik orang lain.",
    ],
  },
  {
    judul: "Bukan buatan AI",
    isi: ["Catatan yang isinya dibuat oleh chatbot AI, seluruhnya atau sebagian besar, tidak diterima."],
  },
  {
    judul: "Gratis, tidak diperjualbelikan",
    isi: ["Semua catatan di Camat bisa diakses gratis. Jangan menjual catatan dari sini, baik catatanmu maupun catatan orang lain."],
  },
  {
    judul: "Peninjauan dan laporan",
    isi: [
      "Setiap catatan baru, dan catatan yang berkasnya diganti, ditinjau admin dulu sebelum tampil ke publik. Kalau ditolak, disembunyikan, atau dihapus admin, kamu menerima alasannya.",
      "Pengguna yang sudah masuk bisa melaporkan catatan yang melanggar. Catatan dengan tiga laporan terbuka atau lebih disembunyikan otomatis sampai admin meninjaunya.",
      "Akun yang melanggar bisa dinonaktifkan admin.",
    ],
  },
  {
    judul: "Data dan akunmu",
    isi: [
      "Nama, program studi, angkatan, foto profil, dan catatanmu yang disetujui tampil di profil publik. Emailmu hanya bisa dilihat olehmu dan admin.",
      "Catatan yang kamu hapus langsung hilang dari tampilan publik, lalu berkasnya dihapus permanen setelah 30 hari.",
      "Kalau akunmu dihapus atas permintaanmu, namamu diganti menjadi “Kontributor”. Catatanmu tetap tampil, kecuali kamu meminta catatannya ikut dihapus.",
    ],
  },
];

export default function SyaratPage() {
  return (
    <div className="min-h-[70vh] bg-canvas">
      <div className="mx-auto max-w-2xl px-5 pt-12 pb-20">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Syarat dan ketentuan</h1>
        <p className="mt-2 text-ink-soft">
          Versi {VERSI_SK}. Kamu menyetujuinya saat membuat akun, dan versi yang kamu setujui ikut dicatat.
        </p>
        <ol className="mt-8 space-y-7 rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.05)] sm:p-8">
          {BAGIAN.map((b, i) => (
            <li key={b.judul}>
              <h2 className="text-lg font-bold">
                {i + 1}. {b.judul}
              </h2>
              {b.isi.map((t) => (
                <p key={t} className="mt-2 leading-relaxed text-ink-soft">
                  {t}
                </p>
              ))}
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-ink-soft">
          Menemukan catatan yang melanggar? Buka catatannya, lalu tekan “Laporkan catatan ini”. Belum punya akun?{" "}
          <Link href="/daftar" className="font-semibold text-ink underline underline-offset-2">
            Buat akun
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

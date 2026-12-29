import { periksa, SKEMA, type STATUS_CATATAN } from "./validasi";

/** Bagian halaman Unggah Catatan (SKPL-F-06) yang tidak butuh React, supaya bisa dites. */

export type IsianUnggah = {
  judul: string;
  semester: string;
  matkul: string; // slug
  tahunAjaran: string;
  pertemuan: string; // "" = tidak diisi
  deskripsi: string;
  tag: string;
  pernyataanKaryaSendiri: boolean;
};
export type GalatUnggah = Partial<Record<keyof IsianUnggah | "berkas", string>>;

/** Tahun ajaran berjalan lebih dulu, lalu yang sebelumnya. Tahun ajaran baru dihitung mulai Agustus. */
export function daftarTahunAjaran(sekarang: Date, jumlah = 8) {
  const [tahun, bulan] = sekarang.toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }).split("-").map(Number);
  const awal = bulan >= 8 ? tahun : tahun - 1;
  return Array.from({ length: jumlah }, (_, i) => `${awal - i}/${awal - i + 1}`);
}

/**
 * Aturannya tetap dari SKEMA yang dipakai API; di sini hanya kalimatnya dibuat sesuai kolomnya.
 * `perluPernyataan` false: mengubah keterangan saja, tanpa mengganti berkasnya (SKPL-F-07).
 */
export function periksaIsian(isian: IsianUnggah, perluPernyataan = true): GalatUnggah {
  const r = periksa(SKEMA.catatanBerkas, isian);
  const galat: GalatUnggah = r.ok ? {} : { ...r.galat };
  if (!isian.matkul) galat.matkul = "Pilih mata kuliahnya dulu.";
  if (!isian.semester) galat.semester = "Pilih semesternya dulu.";
  if (!isian.tahunAjaran) galat.tahunAjaran = "Pilih tahun ajarannya dulu.";
  if (!perluPernyataan) delete galat.pernyataanKaryaSendiri;
  if (galat.judul) galat.judul = isian.judul.trim() ? "Judul harus 5–120 karakter supaya mudah dicari." : "Isi judulnya dulu.";
  if (galat.deskripsi) galat.deskripsi = "Deskripsi maksimal 500 karakter.";
  return galat;
}

export function susunData(isian: IsianUnggah, berkas: File | null) {
  const data = new FormData();
  for (const [kolom, nilai] of Object.entries(isian)) data.set(kolom, String(nilai));
  if (berkas) data.set("berkas", berkas);
  return data;
}

export type Progres = { terkirim: number; total: number };
export type HasilUnggah =
  | { ok: true; status: (typeof STATUS_CATATAN)[number] }
  | { ok: false; alasan: "ditolak" | "sesi" | "putus" | "batal"; pesan: string; galat?: GalatUnggah };

const MASIH_ADA = "Isian dan berkasmu masih ada di sini.";

/** Tanpa kemajuan selama ini berarti koneksinya macet: peramban bisa menunggu belasan menit sebelum menyerah. */
const BATAS_MACET = 60_000;
/** Server masih memeriksa dan mengompresi gambar setelah semua byte diterima. */
const BATAS_JAWABAN = 120_000;

function bacaJawaban(status: number, teks: string): HasilUnggah {
  let body: { id?: string; status?: (typeof STATUS_CATATAN)[number]; pesan?: string; galat?: GalatUnggah } | null = null;
  try {
    body = JSON.parse(teks);
  } catch {
    // bukan dari API kita, mis. halaman galat dari server perantara
  }
  if ((status === 201 || status === 200) && body?.id) return { ok: true, status: body.status ?? "Menunggu" };
  if (status === 401) return { ok: false, alasan: "sesi", pesan: `Sesimu sudah berakhir. ${MASIH_ADA}` };
  const ditolak = (pesan: string): HasilUnggah => ({ ok: false, alasan: "ditolak", pesan, galat: body?.galat });
  if (body?.galat) return ditolak("Catatan belum terkirim. Periksa isian yang ditandai.");
  if (body?.pesan) return ditolak(body.pesan);
  if (status === 413) return ditolak("Server menolak berkas ini karena terlalu besar. Kompres dulu, atau pilih berkas yang lebih kecil.");
  return ditolak(`Server sedang bermasalah (kode ${status}). ${MASIH_ADA} Coba lagi beberapa saat lagi.`);
}

/**
 * Kirim catatan baru ke POST /api/catatan, atau perubahannya ke PATCH /api/catatan/[ubah]. Memakai XMLHttpRequest karena fetch belum bisa melaporkan
 * berapa byte yang sudah terkirim. `onProgres(null)` berarti semua byte sudah terkirim dan
 * tinggal menunggu jawaban server. Tidak pernah melempar.
 */
export function unggahCatatan(
  data: FormData,
  { onProgres, batal, ubah }: { onProgres: (p: Progres | null) => void; batal: AbortSignal; ubah?: string },
): Promise<HasilUnggah> {
  const ULANGI = `${MASIH_ADA} Periksa internetmu, lalu tekan ${ubah ? "Simpan Perubahan" : "Unggah Catatan"} lagi.`;
  return new Promise((selesai) => {
    const xhr = new XMLHttpRequest();
    let terkirimSemua = false;
    let penjaga: ReturnType<typeof setTimeout>;
    const jaga = (ms: number) => {
      clearTimeout(penjaga);
      penjaga = setTimeout(() => xhr.abort(), ms);
    };
    const tutup = (hasil: HasilUnggah) => {
      clearTimeout(penjaga);
      selesai(hasil);
    };
    const putus = () =>
      tutup({
        ok: false,
        alasan: "putus",
        pesan: terkirimSemua
          ? `Koneksi terputus sebelum server menjawab, jadi belum pasti catatanmu tersimpan. ${ULANGI}`
          : `Koneksi terputus sebelum berkasnya terkirim semua. ${ULANGI}`,
      });

    xhr.upload.onprogress = (e) => {
      jaga(BATAS_MACET);
      onProgres({ terkirim: e.loaded, total: e.total });
    };
    xhr.upload.onload = () => {
      terkirimSemua = true;
      jaga(BATAS_JAWABAN);
      onProgres(null);
    };
    xhr.onload = () => tutup(bacaJawaban(xhr.status, xhr.responseText));
    xhr.onabort = () => (batal.aborted ? tutup({ ok: false, alasan: "batal", pesan: `Unggahan dibatalkan. ${MASIH_ADA}` }) : putus());
    xhr.onerror = async () => {
      // berkas yang diubah atau dipindah setelah dipilih juga gagal seperti koneksi putus,
      // padahal mengulang tidak akan pernah berhasil
      const berkas = data.get("berkas");
      if (berkas instanceof File) {
        try {
          await berkas.slice(0, 1).arrayBuffer();
        } catch {
          const pesan = `“${berkas.name}” berubah atau dipindah setelah kamu pilih. Pilih ulang berkasnya.`;
          return tutup({ ok: false, alasan: "ditolak", pesan: "Berkasnya tidak bisa dibaca lagi. Isian lain masih ada di sini.", galat: { berkas: pesan } });
        }
      }
      putus();
    };
    batal.addEventListener("abort", () => xhr.abort());

    xhr.open(ubah ? "PATCH" : "POST", ubah ? `/api/catatan/${ubah}` : "/api/catatan");
    xhr.send(data);
    jaga(BATAS_MACET);
  });
}

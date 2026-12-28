import type { TipeBerkas } from "./validasi";

/**
 * Pemeriksaan berkas catatan yang dipakai peramban (sebelum dikirim) dan server
 * (lib/berkas.ts), supaya batas dan pesannya tidak pernah berbeda (AB-03, NF-14).
 * Tanpa dependensi Node, jadi aman diimpor Client Component.
 */

const MB = 1024 * 1024;

/** Batas ukuran berkas sesuai SKPL-F-06 / AB-03: tepat 10 MB. */
export const MAKS_UKURAN_BERKAS = 10 * MB; // 10.485.760 byte

/** Dibulatkan ke atas, supaya lebih satu byte pun tidak tertulis "10 MB melebihi batas 10 MB". */
export function pesanTerlaluBesar(byte: number) {
  const mb = (Math.ceil((byte / MB) * 10) / 10).toLocaleString("id-ID");
  return `Ukuran berkas ${mb} MB melebihi batas 10 MB. Kompres dulu, atau pilih berkas yang lebih kecil.`;
}

/**
 * Deteksi tipe berkas dari magic bytes (isi berkas), bukan dari ekstensi atau header MIME.
 * Menegakkan SKPL-NF-14 dan AB-03.
 */
export function deteksiTipeBerkas(buf: Uint8Array): TipeBerkas | null {
  if (buf.length < 8) return null;

  // PDF: "%PDF-" (25 50 44 46 2D)
  if (
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return "pdf";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }

  // JPEG/JPG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }

  return null;
}

export type HasilCekBerkas = { ok: true; tipe: TipeBerkas } | { ok: false; pesan: string };

/** Cek ukuran dan isi berkas di peramban. Server tetap mengulang pemeriksaannya. */
export async function cekBerkas(file: File): Promise<HasilCekBerkas> {
  const gagal = (pesan: string) => ({ ok: false as const, pesan });
  if (file.size > MAKS_UKURAN_BERKAS) return gagal(pesanTerlaluBesar(file.size));

  let awal: Uint8Array;
  try {
    awal = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  } catch {
    // folder yang diseret, atau berkas yang diubah, dipindah, atau dihapus setelah dipilih
    return gagal(`“${file.name}” tidak bisa dibaca. Pilih ulang berkasnya, dan pastikan itu bukan folder.`);
  }

  const tipe = deteksiTipeBerkas(awal);
  if (tipe) return { ok: true, tipe };
  if (!file.size) return gagal(`“${file.name}” kosong (0 byte). Simpan ulang dari aplikasinya, lalu pilih lagi.`);

  const ekstensi = /\.[a-z0-9]{1,8}$/i.exec(file.name)?.[0].toLowerCase();
  return gagal(
    ekstensi && [".pdf", ".jpg", ".jpeg", ".png"].includes(ekstensi)
      ? `“${file.name}” berakhiran ${ekstensi}, tetapi isinya bukan PDF, JPG, atau PNG. Ekspor ulang dari aplikasi aslinya, lalu pilih lagi.`
      : `Format ${ekstensi ?? "berkas ini"} tidak didukung. Simpan sebagai PDF, JPG, atau PNG dulu, lalu pilih lagi.`,
  );
}

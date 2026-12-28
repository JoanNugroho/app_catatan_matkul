import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { TipeBerkas } from "./validasi";

/** Batas ukuran berkas sesuai SKPL-F-06 / AB-03: tepat 10 MB. */
export const MAKS_UKURAN_BERKAS = 10 * 1024 * 1024; // 10.485.760 byte

/** Dimensi maksimal sisi panjang gambar hasil kompresi agar tulisan tetap tajam terbaca (SKPL-F-08). */
const MAKS_DIMENSI_GAMBAR = 2400;

export const MIME_DARI_TIPE: Record<TipeBerkas, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
};

export const EKSTENSI_DARI_TIPE: Record<TipeBerkas, string> = {
  pdf: ".pdf",
  jpg: ".jpg",
  png: ".png",
};

export type HasilProsesBerkas =
  | {
      ok: true;
      buffer: Buffer;
      tipe: TipeBerkas;
      ukuranByte: number;
      ukuranAsliByte: number;
      terkompresi: boolean;
      namaAsli: string;
    }
  | { ok: false; pesan: string; status?: number };

/** Format ukuran byte ke MB agar pesan galat mudah dipahami pengguna (SKPL 6.1). */
export function formatMB(bytes: number) {
  return (bytes / (1024 * 1024)).toFixed(1).replace(".", ",");
}

/**
 * Deteksi tipe berkas dari magic bytes (isi berkas), bukan dari ekstensi atau header MIME.
 * Menegakkan SKPL-NF-14 dan AB-03.
 */
export function deteksiTipeBerkas(buf: Buffer | Uint8Array): TipeBerkas | null {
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

/** Bersihkan nama berkas agar aman untuk header Content-Disposition dan penyimpanan. */
export function bersihkanNamaBerkas(nama: string | null | undefined, tipe: TipeBerkas) {
  const dasar = path
    .basename(nama || "catatan")
    .replace(/[\r\n"\\/:*?<>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  const ekstensi = EKSTENSI_DARI_TIPE[tipe];
  const tanpaExt = dasar.replace(/\.(pdf|jpe?g|png)$/i, "").trim() || "catatan";
  return `${tanpaExt}${ekstensi}`;
}

/**
 * Kompresi otomatis gambar JPG/PNG (SKPL-F-08) tanpa merusak keterbacaan tulisan.
 * PDF tidak diubah. Bila hasil kompresi lebih besar dari aslinya dan tidak perlu resize,
 * berkas asli tetap dipakai.
 */
export async function kompresGambar(
  buf: Buffer,
  tipe: "jpg" | "png",
): Promise<{ buffer: Buffer; terkompresi: boolean }> {
  const sharpMod = await import("sharp");
  const sharp = sharpMod.default;
  const img = sharp(buf, { failOn: "error" });
  const meta = await img.metadata();
  if (!meta.width || !meta.height) {
    throw new Error("Dimensi gambar tidak valid.");
  }

  const perluResize = meta.width > MAKS_DIMENSI_GAMBAR || meta.height > MAKS_DIMENSI_GAMBAR;
  let pipeline = sharp(buf, { failOn: "error" }).rotate();
  if (perluResize) {
    pipeline = pipeline.resize({
      width: MAKS_DIMENSI_GAMBAR,
      height: MAKS_DIMENSI_GAMBAR,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  const hasil =
    tipe === "jpg"
      ? await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer()
      : await pipeline.png({ compressionLevel: 9, adaptiveFiltering: true, effort: 8 }).toBuffer();

  if (hasil.byteLength < buf.byteLength || perluResize) {
    return { buffer: hasil, terkompresi: true };
  }
  return { buffer: buf, terkompresi: false };
}

/** Validasi ukuran ≤ 10 MB, periksa magic bytes, dan kompres gambar (JPG/PNG) bila perlu. */
export async function validasiDanProsesBerkas(file: File): Promise<HasilProsesBerkas> {
  if (!file || file.size === 0) {
    return {
      ok: false,
      pesan: "Berkas kosong. Pilih berkas PDF, JPG, atau PNG yang valid.",
      status: 400,
    };
  }

  if (file.size > MAKS_UKURAN_BERKAS) {
    return {
      ok: false,
      pesan: `Ukuran berkas ${formatMB(file.size)} MB melebihi batas 10 MB. Kompres atau pilih berkas yang lebih kecil.`,
      status: 413,
    };
  }

  const asli = Buffer.from(await file.arrayBuffer());
  if (asli.byteLength === 0) {
    return {
      ok: false,
      pesan: "Berkas kosong. Pilih berkas PDF, JPG, atau PNG yang valid.",
      status: 400,
    };
  }
  if (asli.byteLength > MAKS_UKURAN_BERKAS) {
    return {
      ok: false,
      pesan: `Ukuran berkas ${formatMB(asli.byteLength)} MB melebihi batas 10 MB. Kompres atau pilih berkas yang lebih kecil.`,
      status: 413,
    };
  }

  const tipe = deteksiTipeBerkas(asli);
  if (!tipe) {
    return {
      ok: false,
      pesan: "Format berkas tidak didukung. Unggah berkas PDF, JPG, JPEG, atau PNG yang asli.",
      status: 400,
    };
  }

  let buffer: Buffer = asli;
  let terkompresi = false;

  if (tipe === "jpg" || tipe === "png") {
    try {
      const hasil = await kompresGambar(asli, tipe);
      buffer = hasil.buffer;
      terkompresi = hasil.terkompresi;
    } catch {
      return {
        ok: false,
        pesan: "Berkas gambar rusak atau tidak dapat dibaca. Coba ekspor ulang lalu unggah kembali.",
        status: 400,
      };
    }
  }

  if (buffer.byteLength > MAKS_UKURAN_BERKAS) {
    return {
      ok: false,
      pesan: `Ukuran berkas ${formatMB(buffer.byteLength)} MB melebihi batas 10 MB.`,
      status: 413,
    };
  }

  return {
    ok: true,
    buffer,
    tipe,
    ukuranByte: buffer.byteLength,
    ukuranAsliByte: asli.byteLength,
    terkompresi,
    namaAsli: bersihkanNamaBerkas(file.name, tipe),
  };
}

/** Root folder penyimpanan lokal (mudah dialihkan lewat env STORAGE_DIR). */
export function rootPenyimpanan() {
  const envDir = process.env.STORAGE_DIR?.trim();
  return envDir ? path.resolve(envDir) : path.join(process.cwd(), ".data", "berkas");
}

/** Pastikan path relatif tidak keluar dari root penyimpanan (mencegah path traversal). */
export function lokasiBerkasAman(kunci: string) {
  const root = rootPenyimpanan();
  const target = path.resolve(root, kunci);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
    throw new Error("Path berkas tidak valid.");
  }
  return target;
}

export function buatKunciBerkas(catatanId: string, tipe: TipeBerkas) {
  const amanId = catatanId.replace(/[^a-z0-9-_]/gi, "").slice(0, 80) || "catatan";
  const acak = randomBytes(4).toString("hex");
  return `catatan/${amanId}-${acak}${EKSTENSI_DARI_TIPE[tipe]}`;
}

export async function simpanBerkas(kunci: string, buffer: Buffer) {
  const tujuan = lokasiBerkasAman(kunci);
  await mkdir(path.dirname(tujuan), { recursive: true });
  await writeFile(tujuan, buffer);
  return kunci;
}

export async function bacaBerkas(kunci: string): Promise<Buffer | null> {
  try {
    const tujuan = lokasiBerkasAman(kunci);
    return await readFile(tujuan);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") return null;
    throw e;
  }
}

export async function hapusBerkas(kunci: string | null | undefined) {
  if (!kunci) return;
  try {
    const tujuan = lokasiBerkasAman(kunci);
    await unlink(tujuan);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") throw e;
  }
}

/** Cek apakah tamu diperbolehkan melihat pratinjau penuh (SKPL 10.2 pertanyaan terbuka). */
export function pratinjauTamuDiizinkan() {
  return process.env.IZINKAN_PRATINJAU_TAMU === "true";
}

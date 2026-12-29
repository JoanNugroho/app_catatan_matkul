import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { deteksiTipeBerkas, MAKS_UKURAN_BERKAS, pesanTerlaluBesar } from "./cek-berkas";
import type { TipeBerkas } from "./validasi";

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

/** Bersihkan nama berkas agar aman untuk header Content-Disposition dan penyimpanan. */
export function bersihkanNamaBerkas(nama: string | null | undefined, tipe: TipeBerkas) {
  const dasar = path
    .basename(nama || "catatan")
    .replace(/[\p{Cc}"\\/:*?<>|]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  const ekstensi = EKSTENSI_DARI_TIPE[tipe];
  const tanpaExt = dasar.replace(/\.(pdf|jpe?g|png)$/i, "").trim() || "catatan";
  return `${tanpaExt}${ekstensi}`;
}

/** Header hanya menerima ASCII di `filename`; nama aslinya lewat `filename*`, yang dibaca semua peramban sekarang. */
export function headerDisposition(cara: "inline" | "attachment", nama: string) {
  const ascii = nama.replace(/[^\x20-\x7e]/g, "_");
  // toWellFormed: nama yang dipotong bisa berakhir di tengah emoji
  return `${cara}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nama.toWellFormed())}`;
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
      pesan: pesanTerlaluBesar(file.size),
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
      pesan: pesanTerlaluBesar(asli.byteLength),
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
      pesan: pesanTerlaluBesar(buffer.byteLength),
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

/** Cek apakah penyimpanan menggunakan Vercel Blob (otomatis aktif bila BLOB_READ_WRITE_TOKEN diisi). */
export function pakaiVercelBlob() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function isUrlBlob(kunci: string) {
  return /^https?:\/\//i.test(kunci);
}

function aksesBlob(): "public" | "private" {
  return process.env.BLOB_ACCESS === "private" ? "private" : "public";
}

/** Root folder penyimpanan lokal (mudah dialihkan lewat env STORAGE_DIR; di Vercel memakai /tmp). */
export function rootPenyimpanan() {
  const envDir = process.env.STORAGE_DIR?.trim();
  if (envDir) return path.resolve(envDir);
  if (process.env.VERCEL) return path.join(os.tmpdir(), "catatan-matkul", "berkas");
  return path.join(process.cwd(), ".data", "berkas");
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
  if (pakaiVercelBlob()) {
    const { put } = await import("@vercel/blob");
    const akses = aksesBlob();
    try {
      const blob = await put(kunci, buffer, {
        access: akses,
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      return blob.url;
    } catch (e) {
      // Jika store Vercel Blob memakai mode akses berbeda, coba mode satunya otomatis
      const pesan = (e as Error)?.message ?? "";
      if (/private|public/i.test(pesan)) {
        const cadangan = akses === "public" ? "private" : "public";
        const blob = await put(kunci, buffer, {
          access: cadangan,
          addRandomSuffix: false,
          allowOverwrite: true,
        });
        return blob.url;
      }
      throw e;
    }
  }
  const tujuan = lokasiBerkasAman(kunci);
  await mkdir(path.dirname(tujuan), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ tujuan, buffer);
  return kunci;
}

export async function bacaBerkas(kunci: string): Promise<Buffer | null> {
  if (isUrlBlob(kunci)) {
    const { get } = await import("@vercel/blob");
    const akses: "public" | "private" = kunci.includes(".private.blob.")
      ? "private"
      : kunci.includes(".public.blob.")
        ? "public"
        : aksesBlob();
    const res = await get(kunci, { access: akses });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return Buffer.from(await new Response(res.stream).arrayBuffer());
  }
  try {
    const tujuan = lokasiBerkasAman(kunci);
    return await readFile(/*turbopackIgnore: true*/ tujuan);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") return null;
    throw e;
  }
}

export async function hapusBerkas(kunci: string | null | undefined) {
  if (!kunci) return;
  if (isUrlBlob(kunci)) {
    if (!pakaiVercelBlob()) return;
    const { del } = await import("@vercel/blob");
    await del(kunci);
    return;
  }
  try {
    const tujuan = lokasiBerkasAman(kunci);
    await unlink(/*turbopackIgnore: true*/ tujuan);
  } catch (e) {
    const code = (e as NodeJS.ErrnoException)?.code;
    if (code !== "ENOENT") throw e;
  }
}

/** Cek apakah tamu diperbolehkan melihat pratinjau penuh (SKPL 10.2 pertanyaan terbuka). */
export function pratinjauTamuDiizinkan() {
  return process.env.IZINKAN_PRATINJAU_TAMU === "true";
}

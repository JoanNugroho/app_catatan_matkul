import { getDocument, GlobalWorkerOptions } from "pdfjs-dist/legacy/build/pdf.mjs";

/**
 * Sambungan ke pdf.js. Ambil hanya lewat `await import("@/lib/pdf")` di peramban saat catatannya
 * memang PDF: pustaka dan worker-nya ±2 MB. Build legacy dipakai supaya HP lama tetap bisa.
 */

GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();

const PAKET = "/node_modules/pdfjs-dist";
const FOLDER = { wasmUrl: "wasm", standardFontDataUrl: "standard_fonts", cMapUrl: "cmaps" };

/**
 * URL berkas pendukung pdf.js: dekoder gambar hasil pindai, font standar yang tidak ditanam di PDF,
 * dan peta karakter Asia. Isinya baru diunduh kalau PDF-nya butuh. Polanya harus ditulis langsung
 * di sini; `?url` diatur di next.config.ts.
 */
const PENDUKUNG = import.meta.glob<string>(
  [
    "/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg}.wasm",
    "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
    "/node_modules/pdfjs-dist/cmaps/*.bcmap",
  ],
  { eager: true, query: "?url", import: "default" },
);

class AmbilPendukung {
  async fetch({ kind, filename }: { kind: keyof typeof FOLDER; filename: string }) {
    const res = await fetch(PENDUKUNG[`${PAKET}/${FOLDER[kind]}/${filename}`]);
    if (!res.ok) throw new Error(`Berkas pendukung pdf.js gagal dimuat: ${filename}`);
    return new Uint8Array(await res.arrayBuffer());
  }
}

/** `data` berpindah ke worker, jadi tidak bisa dipakai lagi setelahnya. Panggil `destroy()` kalau sudah selesai. */
export function bukaPdf(data: ArrayBuffer) {
  // font bawaan perangkat tidak dipakai, supaya hasilnya sama di laptop dan HP
  return getDocument({ data, BinaryDataFactory: AmbilPendukung, useSystemFonts: false });
}

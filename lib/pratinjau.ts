/** Bagian pratinjau dan unduh berkas (SKPL-F-12, F-13) yang tidak butuh React, supaya bisa dites. */

export type GagalBerkas = {
  ok: false;
  /** `rusak` dan `terkunci` dari isi berkasnya, sisanya dari pengambilannya. */
  alasan: "sesi" | "hilang" | "putus" | "server" | "batal" | "rusak" | "terkunci";
  /** Penyebabnya saja; cara memperbaikinya ditambahkan <TeksGagal>. */
  pesan: string;
};
export type HasilBerkas = { ok: true; blob: Blob; nama: string } | GagalBerkas;

const gagal = (alasan: GagalBerkas["alasan"], pesan: string): GagalBerkas => ({ ok: false, alasan, pesan });

/** Tanpa kemajuan selama ini berarti koneksinya macet: peramban bisa menunggu belasan menit sebelum menyerah. */
const BATAS_MACET = 60_000;

/** Nama dari Content-Disposition. `filename*` didahulukan karena bisa memuat huruf di luar ASCII. */
export function namaDariHeader(header: string | null) {
  const kode = header?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  try {
    if (kode) return decodeURIComponent(kode);
  } catch {
    // kodenya rusak: pakai nama biasa di bawah
  }
  return header?.match(/filename="([^"]*)"/i)?.[1] ?? "";
}

/**
 * Ambil berkas catatan. Lewat fetch, bukan tautan atau <img src> biasa, supaya kemajuannya bisa
 * ditampilkan dan kegagalannya bisa dijelaskan. Tidak pernah melempar.
 */
export async function ambilBerkas(
  url: string,
  { onProgres, batal, segar }: { onProgres?: (byte: number) => void; batal?: AbortSignal; segar?: boolean } = {},
): Promise<HasilBerkas> {
  const kendali = new AbortController();
  const hentikan = () => kendali.abort();
  let penjaga: ReturnType<typeof setTimeout> | undefined;
  const jaga = () => {
    clearTimeout(penjaga);
    penjaga = setTimeout(hentikan, BATAS_MACET);
  };
  batal?.addEventListener("abort", hentikan);
  jaga();
  try {
    const res = await fetch(url, { signal: kendali.signal, cache: segar ? "no-store" : "default" });
    if (res.status === 401) return gagal("sesi", "Sesimu sudah berakhir.");
    if (res.status === 404) return gagal("hilang", "Berkas catatan ini tidak ditemukan.");
    if (!res.ok || !res.body) return gagal("server", `Server sedang bermasalah (kode ${res.status}).`);

    const potongan: Uint8Array<ArrayBuffer>[] = [];
    let diterima = 0;
    const pembaca = res.body.getReader();
    for (let r = await pembaca.read(); !r.done; r = await pembaca.read()) {
      jaga();
      potongan.push(r.value);
      diterima += r.value.length;
      onProgres?.(diterima);
    }
    return {
      ok: true,
      blob: new Blob(potongan, { type: res.headers.get("content-type") ?? "" }),
      nama: namaDariHeader(res.headers.get("content-disposition")),
    };
  } catch {
    return batal?.aborted ? gagal("batal", "Dibatalkan.") : gagal("putus", "Koneksi terputus sebelum berkasnya selesai diterima.");
  } finally {
    clearTimeout(penjaga);
    batal?.removeEventListener("abort", hentikan);
  }
}

/** Kenapa sebuah PDF gagal dibuka. Selain dua galat dari pdf.js ini, yang gagal adalah memuat pustakanya. */
export function gagalPdf(e: unknown): GagalBerkas {
  const nama = (e as Error | null)?.name;
  if (nama === "PasswordException") return gagal("terkunci", "PDF ini dikunci kata sandi, jadi isinya tidak bisa ditampilkan.");
  if (nama === "InvalidPDFException") return gagal("rusak", "PDF ini rusak atau tidak lengkap, jadi tidak bisa ditampilkan.");
  return gagal("putus", "Penampil PDF-nya gagal dimuat.");
}

/** ±32 MB memori per halaman; peramban di HP membatasi memori untuk semua kanvas. */
const BATAS_PIKSEL = 8_000_000;

/** Lebar kanvas dalam piksel layar untuk halaman selebar `lebar` piksel CSS. `rasio` = tinggi dibagi lebar. */
export function lebarKanvas(lebar: number, rasio: number, kerapatan: number) {
  return Math.floor(Math.min(lebar * kerapatan, Math.sqrt(BATAS_PIKSEL / rasio)));
}

/**
 * Nomor halaman yang sedang dibaca. `bawah` = letak tepi bawah tiap halaman, dihitung dari awal isi kotak.
 * Garis bacanya turun dari tepi atas ke tepi bawah kotak selama digulir, jadi awalnya selalu halaman 1 dan
 * ujungnya selalu halaman terakhir, walau beberapa slide terlihat sekaligus.
 */
export function halamanDibaca(
  bawah: number[],
  { scrollTop, scrollHeight, clientHeight }: Pick<Element, "scrollTop" | "scrollHeight" | "clientHeight">,
) {
  const garis = (scrollTop / Math.max(1, scrollHeight - clientHeight)) * scrollHeight;
  const i = bawah.findIndex((b) => b > garis);
  return i < 0 ? bawah.length : i + 1;
}

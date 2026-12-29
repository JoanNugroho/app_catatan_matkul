"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { formatUkuran } from "@/lib/format";
import { ambilBerkas, gagalPdf, halamanDibaca, lebarKanvas, type GagalBerkas } from "@/lib/pratinjau";
import type { TipeBerkas } from "@/lib/validasi";

/** Skala terhadap lebar kotak; mulai dari pas selebar kotak. */
const ZUM = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const PAS = ZUM.indexOf(1);

type Props = {
  id: string;
  judul: string;
  tipe: TipeBerkas;
  ukuran: number;
  /** Langkah terakhir kalau berkasnya memang bermasalah; menyambung kalimat "kalau tetap gagal, …". */
  saran: string;
  /** Lewati cache peramban, supaya admin tidak menilai berkas yang sudah diganti penulisnya. */
  segar?: boolean;
  /** Tinggi penampil, termasuk bilah atasnya. */
  className?: string;
};

/** Pratinjau PDF atau gambar catatan langsung di halaman (SKPL-F-12), dipakai pembaca dan admin (SKPL-F-16). */
export function PenampilBerkas(props: Props) {
  const [percobaan, setPercobaan] = useState(0);
  return <Percobaan key={percobaan} {...props} ulangi={() => setPercobaan((n) => n + 1)} />;
}

function Percobaan({
  id,
  judul,
  tipe,
  ukuran,
  saran,
  segar,
  className = "h-[75svh] min-h-96",
  ulangi,
}: Props & { ulangi: () => void }) {
  // berkasnya disimpan, supaya kembali ke halaman ini tidak mengunduhnya lagi
  const [blob, setBlob] = useState<Blob | null>(null);
  const [diterima, setDiterima] = useState(0);
  const [gagal, setGagal] = useState<GagalBerkas | null>(null);
  const [zum, setZum] = useState(PAS);
  const [halaman, setHalaman] = useState(1);
  const { dok, rasio } = usePdf(tipe === "pdf" ? blob : null, setGagal);
  const kotak = useRef<HTMLDivElement>(null);
  /** Seberapa jauh kotaknya sudah digulir, 0 sampai 1, dan lebar kotaknya saat itu. */
  const maju = useRef({ x: 0.5, y: 0, lebar: 0 });

  useEffect(() => {
    if (blob) return;
    const batal = new AbortController();
    ambilBerkas(`/api/catatan/${id}/berkas`, { batal: batal.signal, segar, onProgres: setDiterima }).then((h) => {
      if (h.ok) setBlob(h.blob);
      else if (h.alasan !== "batal") setGagal(h);
    });
    return () => batal.abort();
  }, [id, segar, blob]);

  function saatDigulir() {
    const k = kotak.current!;
    // HP baru diputar: Safari memotong gulirannya lebih dulu, sebelum `tahan` di bawah mengembalikannya
    if (k.clientWidth !== maju.current.lebar) return;
    maju.current.x = k.scrollWidth > k.clientWidth ? k.scrollLeft / (k.scrollWidth - k.clientWidth) : 0.5;
    maju.current.y = k.scrollTop / Math.max(1, k.scrollHeight - k.clientHeight);
    const bawah = Array.from(k.querySelectorAll<HTMLElement>("[role=img]"), (h) => h.offsetTop + h.offsetHeight);
    setHalaman(halamanDibaca(bawah, k));
  }

  // bacaannya tidak bergeser saat ukurannya berubah, karena zum atau karena HP diputar
  useLayoutEffect(() => {
    const k = kotak.current;
    if (!k) return;
    const tahan = () => {
      maju.current.lebar = k.clientWidth;
      k.scrollLeft = maju.current.x * (k.scrollWidth - k.clientWidth);
      k.scrollTop = maju.current.y * (k.scrollHeight - k.clientHeight);
    };
    tahan();
    const pengamat = new ResizeObserver(tahan);
    pengamat.observe(k);
    return () => pengamat.disconnect();
  }, [zum]);

  if (gagal) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-canvas px-6 py-12 text-center">
        <WarningCircle size={28} weight="fill" className="text-danger" aria-hidden />
        <p className="max-w-md text-sm leading-relaxed">
          <TeksGagal gagal={gagal} ulangi="Coba lagi" saran={saran} />
        </p>
        <button
          type="button"
          onClick={ulangi}
          className="h-10 rounded-full border border-line bg-white px-5 text-sm font-semibold hover:border-ink"
        >
          Coba lagi
        </button>
      </div>
    );
  }

  const siap = tipe === "pdf" ? rasio.length > 0 : Boolean(blob);
  return (
    <div className={`flex flex-col overflow-hidden rounded-2xl border border-line ${className}`}>
      <div className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-line bg-white pr-1.5 pl-4 text-sm">
        <p className="tabular-nums text-ink-soft">
          {!siap ? "Pratinjau" : tipe === "pdf" ? `Halaman ${halaman} dari ${rasio.length}` : "Gambar"}
        </p>
        {siap && (
          <div role="group" aria-label="Ukuran tampilan" className="flex items-center">
            <TombolZum label="Perkecil" mentok={zum === 0} onClick={() => setZum(Math.max(0, zum - 1))}>
              <Minus size={16} weight="bold" aria-hidden />
            </TombolZum>
            <span role="status" className="w-12 text-center tabular-nums text-ink-soft">
              {ZUM[zum] * 100}%
            </span>
            <TombolZum label="Perbesar" mentok={zum === ZUM.length - 1} onClick={() => setZum(Math.min(ZUM.length - 1, zum + 1))}>
              <Plus size={16} weight="bold" aria-hidden />
            </TombolZum>
          </div>
        )}
      </div>
      <div
        ref={kotak}
        tabIndex={0}
        role="region"
        aria-label={`Pratinjau ${judul}`}
        aria-busy={!siap}
        onScroll={saatDigulir}
        className="relative min-h-0 flex-1 overflow-auto bg-canvas focus-visible:-outline-offset-2!"
      >
        {siap ? (
          <div className="mx-auto space-y-3 p-2 sm:p-4" style={{ width: `calc(min(100%, 900px) * ${ZUM[zum]})` }}>
            {tipe === "pdf"
              ? rasio.map((r, i) => (
                  <Halaman key={i} dok={dok} nomor={i + 1} jumlah={rasio.length} rasio={r} kotak={kotak} />
                ))
              : blob && <Gambar blob={blob} judul={judul} onGagal={setGagal} />}
          </div>
        ) : (
          <Memuat diterima={diterima} total={ukuran} selesai={Boolean(blob)} />
        )}
      </div>
    </div>
  );
}

function TombolZum({
  label,
  mentok,
  onClick,
  children,
}: {
  label: string;
  mentok: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  // aria-disabled, bukan disabled, supaya fokus papan ketik tidak hilang saat mentok
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={mentok}
      onClick={onClick}
      className="grid size-10 place-items-center rounded-full hover:bg-canvas aria-disabled:cursor-default aria-disabled:opacity-35 aria-disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function Memuat({ diterima, total, selesai }: { diterima: number; total: number; selesai: boolean }) {
  const persen = selesai ? 100 : total ? Math.min(100, Math.floor((diterima / total) * 100)) : 0;
  return (
    <div className="grid justify-center gap-3 px-6 pt-12 text-center text-sm sm:pt-24">
      <p role="status" className="font-semibold">
        {selesai ? "Menyiapkan halaman…" : "Memuat pratinjau…"}
      </p>
      <div
        role="progressbar"
        aria-label="Progres memuat berkas"
        aria-valuenow={persen}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-52 overflow-hidden rounded-full bg-line"
      >
        <div className="h-full rounded-full bg-ink transition-[width] duration-200" style={{ width: `${persen}%` }} />
      </div>
      <p className="tabular-nums text-ink-soft">
        {formatUkuran(diterima)} dari {formatUkuran(total)}
      </p>
    </div>
  );
}

function Gambar({ blob, judul, onGagal }: { blob: Blob; judul: string; onGagal: (g: GagalBerkas) => void }) {
  const pasang = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img) return;
      const url = URL.createObjectURL(blob);
      img.src = url;
      return () => URL.revokeObjectURL(url);
    },
    [blob],
  );
  return (
    // eslint-disable-next-line @next/next/no-img-element -- blob di memori, tidak bisa lewat pengoptimal gambar Next
    <img
      ref={pasang}
      alt={`Foto catatan ${judul}`}
      onError={() => onGagal({ ok: false, alasan: "rusak", pesan: "Gambar ini rusak, jadi tidak bisa ditampilkan." })}
      className="block w-full rounded-lg bg-white"
    />
  );
}

/* ---------------- PDF ---------------- */

/** Rasio tinggi per lebar semua halaman, supaya tempatnya sudah pas sebelum digambar dan gulirannya tidak melompat. */
async function rasioHalaman(dok: PDFDocumentProxy) {
  const semua = await Promise.allSettled(Array.from({ length: dok.numPages }, (_, i) => dok.getPage(i + 1)));
  return semua.map((h) => {
    if (h.status === "rejected") return Math.SQRT2; // A4; halamannya sendiri nanti menampilkan galat
    const { width, height } = h.value.getViewport({ scale: 1 });
    return height / width;
  });
}

/** pdf.js baru dimuat di sini, jadi halaman catatan tanpa PDF tidak ikut mengunduhnya. */
function usePdf(blob: Blob | null, onGagal: (g: GagalBerkas) => void) {
  const [dok, setDok] = useState<PDFDocumentProxy | null>(null);
  const [rasio, setRasio] = useState<number[]>([]);
  useEffect(() => {
    if (!blob) return;
    let batal = false;
    let tugas: PDFDocumentLoadingTask | undefined;
    (async () => {
      try {
        const [{ bukaPdf }, data] = await Promise.all([import("@/lib/pdf"), blob.arrayBuffer()]);
        if (batal) return;
        tugas = bukaPdf(data);
        const d = await tugas.promise;
        const r = await rasioHalaman(d);
        if (batal) return;
        setRasio(r);
        setDok(d);
      } catch (e) {
        if (!batal) onGagal(gagalPdf(e));
      }
    })();
    return () => {
      batal = true;
      tugas?.destroy().catch(() => {});
      setDok(null); // rasio tetap ada, supaya posisi gulir tidak hilang saat halaman ini dibuka lagi
    };
  }, [blob, onGagal]);
  return { dok, rasio };
}

function kosongkan(tempat: HTMLElement) {
  for (const k of tempat.querySelectorAll("canvas")) {
    k.width = k.height = 0; // memorinya langsung dilepas, tidak menunggu pembersihan peramban
    k.remove();
  }
}

/** Satu halaman PDF. Hanya digambar saat dekat dengan yang terlihat, lalu dilepas lagi supaya memori HP aman. */
function Halaman({
  dok,
  nomor,
  jumlah,
  rasio,
  kotak,
}: {
  dok: PDFDocumentProxy | null;
  nomor: number;
  jumlah: number;
  rasio: number;
  kotak: React.RefObject<HTMLDivElement | null>;
}) {
  const tempat = useRef<HTMLDivElement>(null);
  const [lebar, setLebar] = useState(0); // 0 = jauh dari yang terlihat
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    const el = tempat.current!;
    let dekat = false;
    const ukur = () => setLebar(dekat ? el.clientWidth : 0);
    const pengamat = [
      new IntersectionObserver(
        ([e]) => {
          dekat = e.isIntersecting;
          ukur();
        },
        { root: kotak.current, rootMargin: "100% 0px" },
      ),
      new ResizeObserver(ukur),
    ];
    pengamat.forEach((p) => p.observe(el));
    return () => {
      pengamat.forEach((p) => p.disconnect());
      kosongkan(el);
    };
  }, [kotak]);

  useEffect(() => {
    const el = tempat.current!;
    if (!lebar) return kosongkan(el);
    if (!dok) return;
    let batal = false;
    let tugas: RenderTask | undefined;
    // ditunda sebentar supaya menggulir cepat atau mengubah ukuran jendela tidak menggambar berkali-kali
    const tunda = setTimeout(async () => {
      try {
        const hal = await dok.getPage(nomor);
        if (batal) return;
        const asli = hal.getViewport({ scale: 1 }).width;
        const viewport = hal.getViewport({ scale: lebarKanvas(lebar, rasio, window.devicePixelRatio) / asli });
        const kanvas = document.createElement("canvas");
        kanvas.width = Math.round(viewport.width);
        kanvas.height = Math.round(viewport.height);
        kanvas.className = "absolute inset-0 size-full";
        tugas = hal.render({ canvas: kanvas, viewport });
        await tugas.promise;
        if (batal) return;
        kosongkan(el); // gambar lama baru diganti sekarang, jadi mengubah ukuran tidak berkedip
        el.append(kanvas);
        setGagal(false);
      } catch {
        if (!batal) setGagal(true);
      }
    }, 80);
    return () => {
      batal = true;
      clearTimeout(tunda);
      tugas?.cancel();
    };
  }, [dok, nomor, lebar, rasio]);

  return (
    <div
      ref={tempat}
      role="img"
      aria-label={`Halaman ${nomor} dari ${jumlah}${gagal ? ", tidak bisa digambar" : ""}`}
      className="relative grid w-full place-items-center bg-white text-sm text-ink-soft shadow-[0_1px_3px_rgba(0,0,0,.12)]"
      style={{ aspectRatio: `1 / ${rasio}` }}
    >
      {gagal ? `Halaman ${nomor} tidak bisa digambar. Unduh berkasnya untuk melihat halaman ini.` : `Halaman ${nomor}`}
    </div>
  );
}

/* ---------------- galat ---------------- */

/** Penyebab gagalnya beserta cara memperbaikinya. `ulangi` = nama tombol yang ditekan untuk mencoba lagi. */
export function TeksGagal({ gagal: { alasan, pesan }, ulangi, saran }: { gagal: GagalBerkas; ulangi: string; saran: string }) {
  return (
    <>
      {pesan}{" "}
      {alasan === "sesi" ? (
        <>
          <Link href="/masuk" target="_blank" className="font-semibold underline">
            Masuk lagi di tab baru
          </Link>
          , lalu tekan {ulangi}.
        </>
      ) : alasan === "putus" ? (
        `Periksa internetmu, lalu tekan ${ulangi}.`
      ) : alasan === "server" ? (
        `Tunggu sebentar, lalu tekan ${ulangi}.`
      ) : alasan === "hilang" ? (
        `Muat ulang halaman ini. Kalau tetap tidak ada, ${saran}.`
      ) : alasan === "terkunci" ? (
        `Pembaca lain juga tidak bisa membukanya, jadi ${saran}.`
      ) : (
        `Kalau hasil unduhannya juga tidak bisa dibuka, ${saran}.`
      )}
    </>
  );
}

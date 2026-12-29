"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { FileJpg, FilePdf, FilePng, File as FileUmum, UploadSimple } from "@phosphor-icons/react/dist/ssr";
import { formatUkuran } from "@/lib/format";

const TERIMA = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

const tombol =
  "inline-flex h-9 cursor-pointer items-center rounded-[3px] border border-line bg-lembar px-4 text-sm font-semibold hover:border-ink";

/**
 * Area seret-lepas untuk satu berkas catatan (UI-06, AB-04). Input berkasnya input asli yang hanya
 * disembunyikan dari pandangan, jadi klik, papan ketik, pembaca layar, dan kamera HP memakai
 * pemilih bawaan peramban.
 */
export function AreaBerkas({
  id,
  berkas,
  galat,
  nonaktif,
  lama,
  onPilih,
  onHapus,
}: {
  id: string;
  berkas: File | null;
  galat?: string;
  nonaktif: boolean;
  /** Berkas yang sudah tersimpan, saat mengubah catatan: tidak wajib memilih berkas baru. */
  lama?: string;
  onPilih: (daftar: File[]) => void;
  onHapus: () => void;
}) {
  const [seret, setSeret] = useState(false);
  const isian = useRef<HTMLInputElement>(null);
  const pilih = useEffectEvent((daftar: File[]) => {
    if (!nonaktif) onPilih(daftar);
  });

  // Di koneksi lambat, berkas bisa sudah dipilih sebelum React siap, dan onChange-nya tidak pernah terpanggil.
  // Setelah diambil isiannya kosong, jadi efek yang berjalan lagi tidak memilihnya dua kali.
  useEffect(() => {
    const el = isian.current;
    if (!el?.files?.length) return;
    pilih([...el.files]);
    el.value = "";
  }, []);

  // Berkas boleh dilepas di mana saja di halaman. Tanpa ini, lepasan yang meleset dari area
  // membuat peramban membuka berkasnya dan semua isian hilang.
  useEffect(() => {
    const lepas = new AbortController();
    const { signal } = lepas;
    let usai: ReturnType<typeof setTimeout>;
    const membawaBerkas = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    window.addEventListener(
      "dragover",
      (e) => {
        if (!membawaBerkas(e)) return;
        e.preventDefault();
        setSeret(true);
        // peramban mengulang dragover selama berkas masih di atas halaman: kalau berhenti, berarti sudah pergi
        clearTimeout(usai);
        usai = setTimeout(() => setSeret(false), 500);
      },
      { signal },
    );
    window.addEventListener(
      "drop",
      (e) => {
        if (!membawaBerkas(e)) return;
        e.preventDefault();
        setSeret(false);
        pilih([...(e.dataTransfer?.files ?? [])]);
      },
      { signal },
    );
    return () => lepas.abort();
  }, []);

  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">
        {lama ? (
          <>
            Ganti berkas <span className="font-normal text-ink-soft">(opsional)</span>
          </>
        ) : (
          "Berkas catatan"
        )}
      </label>
      <div
        className={`relative mt-1.5 rounded-xl border-2 border-dashed transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[#1597f0] ${
          seret && !nonaktif ? "border-ink bg-canvas" : galat ? "border-[#c43a28]" : "border-isian"
        }`}
      >
        <input
          ref={isian}
          id={id}
          type="file"
          accept={TERIMA}
          required={!lama}
          disabled={nonaktif}
          aria-invalid={Boolean(galat)}
          aria-describedby={`${id}-nama ${id}-ket`}
          onChange={(e) => {
            onPilih([...(e.target.files ?? [])]);
            e.target.value = ""; // supaya berkas yang sama bisa dipilih lagi setelah diperbaiki
          }}
          className="sr-only"
        />
        {berkas ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3 p-4">
            <IkonBerkas nama={berkas.name} />
            <p id={`${id}-nama`} className="min-w-0 flex-1 basis-40 text-sm">
              <span className="line-clamp-2 font-semibold [overflow-wrap:anywhere]">{berkas.name}</span>
              <span className="text-xs text-ink-soft">{formatUkuran(berkas.size)}</span>
            </p>
            {!nonaktif && (
              <div className="flex gap-2">
                <label htmlFor={id} className={tombol}>
                  Ganti
                </label>
                <button
                  type="button"
                  onClick={() => {
                    onHapus();
                    document.getElementById(id)?.focus(); // tombolnya hilang, fokus jangan ikut hilang
                  }}
                  className={tombol}
                >
                  Hapus
                </button>
              </div>
            )}
          </div>
        ) : (
          <label htmlFor={id} className="flex cursor-pointer flex-col items-center px-5 py-9 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-canvas">
              <UploadSimple size={22} weight="bold" aria-hidden />
            </span>
            <span className="mt-3 text-sm">
              {seret && !nonaktif ? (
                <span className="font-semibold">Lepaskan berkasnya</span>
              ) : (
                <>
                  <span className="pointer-coarse:hidden">Seret berkas ke sini, atau </span>
                  <span className="font-semibold underline underline-offset-4">
                    <span className="pointer-coarse:hidden">pilih dari komputermu</span>
                    <span className="hidden pointer-coarse:inline">Pilih berkas atau foto catatanmu</span>
                  </span>
                </>
              )}
            </span>
            <span className="mt-1.5 text-xs text-ink-soft">PDF, JPG, atau PNG, maksimal 10 MB</span>
          </label>
        )}
      </div>
      <p
        id={`${id}-ket`}
        className={`mt-1.5 text-xs [overflow-wrap:anywhere] empty:hidden ${galat ? "text-[#c43a28]" : "text-ink-soft"}`}
      >
        {galat ?? (lama && `Berkas sekarang: ${lama}. ${berkas ? "Akan diganti dengan yang di atas." : "Tetap dipakai kalau tidak diganti."}`)}
      </p>
    </div>
  );
}

function IkonBerkas({ nama }: { nama: string }) {
  const gaya = { size: 36, weight: "duotone", "aria-hidden": true, className: "shrink-0" } as const;
  if (/\.pdf$/i.test(nama)) return <FilePdf {...gaya} />;
  if (/\.png$/i.test(nama)) return <FilePng {...gaya} />;
  if (/\.jpe?g$/i.test(nama)) return <FileJpg {...gaya} />;
  return <FileUmum {...gaya} />;
}

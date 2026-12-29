"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { cekBerkas } from "@/lib/cek-berkas";
import type { Catatan, MataKuliah } from "@/lib/data";
import { formatUkuran } from "@/lib/format";
import {
  periksaIsian,
  susunData,
  unggahCatatan,
  type GalatUnggah,
  type HasilUnggah,
  type IsianUnggah,
  type Progres,
} from "@/lib/unggah";
import { AreaBerkas } from "./area-berkas";
import { StatusPill } from "./ui";

type PilihanMatkul = Pick<MataKuliah, "slug" | "kode" | "nama" | "semester" | "prodi">;
type Terkirim = { judul: string; matkul: string; status: Catatan["status"] };
type Props = {
  daftar: PilihanMatkul[];
  /** Yang pertama dipilih otomatis. */
  tahunAjaran: string[];
  /** Slug dari ?matkul=, atau "" kalau tidak ada. */
  matkulAwal: string;
  /** Diisi saat mengubah catatan yang sudah ada (SKPL-F-07). */
  ubah?: {
    id: string;
    /** Berganti setiap kali catatannya tersimpan, supaya form dimulai lagi dari data terbaru. */
    versi: string;
    status: Catatan["status"];
    /** Keterangan berkas yang tersimpan, atau "" untuk catatan lama tanpa berkas. */
    berkas: string;
    isian: IsianUnggah;
  };
};

/** Form unggah catatan (SKPL-F-06, UC-07) dan ubah catatan (SKPL-F-07) beserta konfirmasinya. */
export function FormUnggah(props: Props) {
  const [terkirim, setTerkirim] = useState<Terkirim | null>(null);

  // Next.js hanya menyembunyikan halaman yang ditinggalkan. Konfirmasi yang sudah sempat dibaca
  // (tampil satu detik) dibersihkan saat pergi, supaya kunjungan berikutnya mulai dari form kosong.
  // Kalau unggahan selesai saat halaman tersembunyi, konfirmasinya menunggu sampai pengguna kembali.
  useLayoutEffect(() => {
    if (!terkirim) return;
    let terbaca = false;
    const jeda = setTimeout(() => {
      terbaca = true;
    }, 1000);
    return () => {
      clearTimeout(jeda);
      if (terbaca) setTerkirim(null);
    };
  }, [terkirim]);

  return terkirim ? (
    <Konfirmasi terkirim={terkirim} ubah={Boolean(props.ubah)} onLagi={() => setTerkirim(null)} />
  ) : (
    <Formulir key={props.ubah?.versi} {...props} onSelesai={setTerkirim} />
  );
}

const URUTAN = [
  "berkas",
  "judul",
  "semester",
  "matkul",
  "tahunAjaran",
  "pertemuan",
  "deskripsi",
  "tag",
  "pernyataanKaryaSendiri",
] as const satisfies readonly (keyof GalatUnggah)[];

// 16px di HP: iOS memperbesar halaman kalau tulisan di isian lebih kecil dari itu
const input =
  "mt-1.5 w-full rounded-xl border border-isian bg-white px-3.5 text-base outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-[#e5483b] disabled:bg-canvas disabled:text-ink-soft disabled:opacity-100 sm:text-sm";

const denganMatkul = (isian: IsianUnggah, m: PilihanMatkul | undefined): IsianUnggah =>
  m ? { ...isian, matkul: m.slug, semester: String(m.semester) } : isian;

const tahanPergi = (e: BeforeUnloadEvent) => e.preventDefault();

function Formulir({ daftar, tahunAjaran, matkulAwal, ubah: lama, onSelesai }: Props & { onSelesai: (t: Terkirim) => void }) {
  const uid = useId();
  const router = useRouter();
  const cari = (slug: string) => daftar.find((m) => m.slug === slug);
  const [isian, setIsian] = useState<IsianUnggah>(() =>
    lama ? lama.isian : denganMatkul(
      {
        judul: "",
        semester: "",
        matkul: "",
        tahunAjaran: tahunAjaran[0],
        pertemuan: "",
        deskripsi: "",
        tag: "",
        pernyataanKaryaSendiri: false,
      },
      cari(matkulAwal),
    ),
  );
  const [berkas, setBerkas] = useState<File | null>(null);
  const berkasTerakhir = useRef<File | null>(null);
  const [galat, setGalat] = useState<GalatUnggah>({});
  const [gagal, setGagal] = useState<Extract<HasilUnggah, { ok: false }> | null>(null);
  const [tahap, setTahap] = useState<"isi" | "kirim" | "proses">("isi");
  const [progres, setProgres] = useState<Progres>({ terkirim: 0, total: 1 });
  const batal = useRef<AbortController | null>(null);
  const tombolKirim = useRef<HTMLButtonElement>(null);
  const sibuk = tahap !== "isi";
  // SKPL 8.1: berkas yang disembunyikan admin tidak bisa diganti sebelum dipulihkan
  const berkasTerkunci = lama?.status === "Disembunyikan";
  // AB-01: pernyataannya untuk berkas yang dikirim, jadi tidak ditanyakan lagi kalau berkasnya tetap
  const perluPernyataan = !lama || Boolean(berkas);

  // Isian bertahan saat pindah halaman, jadi "Kirim catatan" dari rak lain harus mengganti matkulnya
  const [awalTerakhir, setAwalTerakhir] = useState(matkulAwal);
  if (matkulAwal !== awalTerakhir) {
    setAwalTerakhir(matkulAwal);
    if (!sibuk) setIsian((v) => denganMatkul(v, cari(matkulAwal)));
  }

  function ubah(kolom: keyof IsianUnggah, nilai: string | boolean) {
    setIsian((v) => {
      if (kolom === "matkul") return denganMatkul(v, cari(String(nilai)));
      const baru = { ...v, [kolom]: nilai };
      if (kolom === "semester" && String(cari(v.matkul)?.semester) !== nilai) baru.matkul = "";
      return baru;
    });
    setGalat((g) => ({ ...g, [kolom]: undefined, ...(kolom === "matkul" && { semester: undefined }) }));
  }

  function gantiBerkas(file: File | null) {
    berkasTerakhir.current = file;
    setBerkas(file);
    setGalat((g) => ({ ...g, berkas: undefined }));
  }

  async function pilihBerkas(pilihan: File[]) {
    if (pilihan.length > 1) {
      const pesan = "Satu catatan hanya untuk satu berkas. Pilih salah satu, atau gabungkan dulu jadi satu PDF.";
      setGalat((g) => ({ ...g, berkas: pesan }));
      return;
    }
    const [file] = pilihan;
    if (!file) return;
    gantiBerkas(file);
    const cek = await cekBerkas(file);
    // berkas dari iCloud atau Google Drive bisa lama dibaca, dan sementara itu sudah diganti
    if (!cek.ok && berkasTerakhir.current === file) setGalat((g) => ({ ...g, berkas: cek.pesan }));
  }

  /** Tandai kolom yang salah lalu bawa pengguna ke yang pertama. */
  function tandai(salah: GalatUnggah) {
    flushSync(() => setGalat(salah));
    const pertama = URUTAN.find((k) => salah[k]);
    if (pertama) document.getElementById(`${uid}-${pertama}`)?.focus();
  }

  async function kirim(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (batal.current) return;
    batal.current = new AbortController();
    setGagal(null);

    // berkas dibaca ulang: bisa saja sudah diubah atau dipindah sejak dipilih
    const cek = berkas
      ? await cekBerkas(berkas)
      : lama
        ? { ok: true as const }
        : { ok: false as const, pesan: "Pilih berkas catatanmu dulu." };
    const salah: GalatUnggah = { ...periksaIsian(isian, perluPernyataan), ...(!cek.ok && { berkas: cek.pesan }) };
    if (Object.keys(salah).length) {
      batal.current = null;
      tandai(salah);
      return;
    }

    setGalat({});
    setTahap("kirim");
    setProgres({ terkirim: 0, total: berkas?.size ?? 1 });
    // bukan lewat efek, supaya tetap berlaku saat pengguna membuka halaman lain selama mengunggah
    window.addEventListener("beforeunload", tahanPergi);
    const hasil = await unggahCatatan(susunData(isian, berkas), {
      batal: batal.current.signal,
      ubah: lama?.id,
      onProgres: (p) => (p ? setProgres(p) : setTahap("proses")),
    });
    window.removeEventListener("beforeunload", tahanPergi);
    batal.current = null;

    if (hasil.ok) {
      onSelesai({ judul: isian.judul.trim(), matkul: cari(isian.matkul)?.nama ?? "", status: hasil.status });
      if (lama) router.refresh();
      return;
    }
    flushSync(() => {
      setTahap("isi");
      setGagal(hasil);
    });
    if (hasil.galat) tandai(hasil.galat);
  }

  const atur = (kolom: Exclude<keyof IsianUnggah, "pernyataanKaryaSendiri">) => ({
    id: `${uid}-${kolom}`,
    name: kolom,
    value: isian[kolom],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => ubah(kolom, e.target.value),
    onBlur: () => {
      // kolom yang masih kosong baru ditandai saat dikirim
      if (isian[kolom]) setGalat((g) => ({ ...g, [kolom]: periksaIsian(isian, perluPernyataan)[kolom] }));
    },
    "aria-invalid": Boolean(galat[kolom]),
    "aria-describedby": `${uid}-${kolom}-ket`,
  });
  const kolom = (nama: keyof IsianUnggah) => ({ id: `${uid}-${nama}`, galat: galat[nama] });

  const semester = [...new Set(daftar.map((m) => m.semester))].sort((a, b) => a - b);
  // tanpa semester, semua matkul tetap bisa dipilih langsung dan semesternya ikut terisi
  const pilihan = isian.semester ? daftar.filter((m) => String(m.semester) === isian.semester) : daftar;
  const kelompokDari = (m: PilihanMatkul) => (isian.semester ? m.prodi : `Semester ${m.semester}`);
  const kelompok = [...new Set(pilihan.map(kelompokDari))];

  return (
    <form
      noValidate
      onSubmit={kirim}
      autoComplete="off"
      className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.05)] sm:p-8"
    >
      <fieldset disabled={sibuk} className="min-w-0 space-y-5">
        <legend className="sr-only">Data catatan</legend>
        <AreaBerkas
          id={`${uid}-berkas`}
          berkas={berkas}
          galat={galat.berkas}
          nonaktif={sibuk || berkasTerkunci}
          lama={lama?.berkas}
          onPilih={pilihBerkas}
          onHapus={() => gantiBerkas(null)}
        />

        {berkasTerkunci && (
          <p className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            Catatan ini sedang disembunyikan admin, jadi berkasnya belum bisa diganti. Keterangannya tetap bisa diubah.
          </p>
        )}

        <Kolom {...kolom("judul")} label="Judul" ket={`${isian.judul.length}/120 karakter`}>
          <input {...atur("judul")} required maxLength={120} placeholder="mis. Normalisasi sampai 3NF" className={`${input} h-11`} />
        </Kolom>

        <div className="grid gap-5 sm:grid-cols-[150px_1fr]">
          <Kolom {...kolom("semester")} label="Semester">
            <select {...atur("semester")} required className={`${input} h-11`}>
              <option value="" disabled>
                Pilih semester
              </option>
              {semester.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </Kolom>
          <Kolom {...kolom("matkul")} label="Mata kuliah">
            <select {...atur("matkul")} required className={`${input} h-11`}>
              <option value="" disabled>
                Pilih mata kuliah
              </option>
              {kelompok.map((k) => (
                <optgroup key={k} label={k}>
                  {pilihan
                    .filter((m) => kelompokDari(m) === k)
                    .map((m) => (
                      <option key={m.slug} value={m.slug}>
                        {m.nama} ({m.kode})
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </Kolom>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Kolom {...kolom("tahunAjaran")} label="Tahun ajaran">
            <select {...atur("tahunAjaran")} required className={`${input} h-11`}>
              {!isian.tahunAjaran && (
                <option value="" disabled>
                  Pilih tahun ajaran
                </option>
              )}
              {tahunAjaran.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Kolom>
          <Kolom {...kolom("pertemuan")} label="Pertemuan ke" opsional={!lama} ket={lama ? undefined : "Kalau kosong, dicatat sebagai pertemuan 1."}>
            <select {...atur("pertemuan")} className={`${input} h-11`}>
              {!lama && <option value="">Tidak diisi</option>}
              {Array.from({ length: 16 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </Kolom>
        </div>

        <Kolom {...kolom("deskripsi")} label="Deskripsi" opsional ket={`${isian.deskripsi.length}/500 karakter`}>
          <textarea
            {...atur("deskripsi")}
            rows={3}
            maxLength={500}
            placeholder="Apa saja yang dibahas di catatan ini?"
            className={`${input} block py-3 leading-relaxed`}
          />
        </Kolom>

        <Kolom {...kolom("tag")} label="Tag" opsional ket="Pisahkan dengan koma, maksimal 8 tag.">
          <input {...atur("tag")} placeholder="mis. SQL, JOIN" className={`${input} h-11`} />
        </Kolom>

        <div hidden={!perluPernyataan}>
          <label htmlFor={`${uid}-pernyataanKaryaSendiri`} className="flex items-start gap-2.5 text-sm text-ink-soft">
            <input
              id={`${uid}-pernyataanKaryaSendiri`}
              type="checkbox"
              required={perluPernyataan}
              checked={isian.pernyataanKaryaSendiri}
              onChange={(e) => ubah("pernyataanKaryaSendiri", e.target.checked)}
              aria-invalid={Boolean(galat.pernyataanKaryaSendiri)}
              aria-describedby={`${uid}-pernyataanKaryaSendiri-ket`}
              className="mt-0.5 size-4 shrink-0 accent-ink"
            />
            <span>Aku menyatakan catatan ini karyaku sendiri dan bukan buatan chatbot AI.</span>
          </label>
          <p id={`${uid}-pernyataanKaryaSendiri-ket`} className="mt-1.5 text-xs text-[#c43a28] empty:hidden">
            {galat.pernyataanKaryaSendiri}
          </p>
        </div>
      </fieldset>

      <div className="mt-6 space-y-4 border-t border-line pt-5">
        {sibuk && <BilahProgres progres={progres} selesai={tahap === "proses"} tanpaBerkas={!berkas} />}
        {gagal && (
          <p
            role={gagal.alasan === "batal" ? "status" : "alert"}
            className={`rounded-xl px-3.5 py-2.5 text-sm ${gagal.alasan === "batal" ? "bg-canvas text-ink-soft" : "bg-[#fde9e5] text-[#a6321f]"}`}
          >
            {gagal.pesan}
            {gagal.alasan === "sesi" && (
              <>
                {" "}
                <Link href="/masuk" target="_blank" className="font-semibold underline">
                  Masuk lagi di tab baru
                </Link>
                , lalu tekan {lama ? "Simpan Perubahan" : "Unggah Catatan"} lagi.
              </>
            )}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row-reverse sm:items-center">
          {/* tidak memakai `disabled`, supaya fokus papan ketik tetap di tombol ini selama mengunggah */}
          <button
            ref={tombolKirim}
            type="submit"
            aria-disabled={sibuk}
            className="h-11 shrink-0 rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-black aria-disabled:cursor-default aria-disabled:opacity-60 aria-disabled:hover:bg-ink"
          >
            {lama ? (sibuk ? "Menyimpan…" : "Simpan Perubahan") : sibuk ? "Mengunggah…" : "Unggah Catatan"}
          </button>
          {tahap === "kirim" && (
            <button
              type="button"
              onClick={() => {
                tombolKirim.current?.focus(); // tombol ini segera hilang
                batal.current?.abort();
              }}
              className="h-11 shrink-0 rounded-full border border-line px-5 text-sm font-semibold hover:border-ink"
            >
              Batalkan
            </button>
          )}
          <p className="text-xs text-ink-soft sm:mr-auto">
            {!lama ? (
              <>
                Catatan baru ditinjau admin dulu sebelum tampil ke publik. Lihat{" "}
                <Link href="/syarat" target="_blank" className="font-semibold underline underline-offset-2">
                  syarat dan ketentuan
                </Link>
                .
              </>
            ) : berkas ? (
              "Berkasnya diganti, jadi catatan ini ditinjau admin lagi sebelum tampil ke publik."
            ) : (
              "Perubahan keterangan langsung berlaku."
            )}
          </p>
        </div>
      </div>
    </form>
  );
}

/** Label, isian, lalu galat atau keterangannya. */
function Kolom({
  id,
  label,
  opsional,
  ket,
  galat,
  children,
}: {
  id: string;
  label: string;
  opsional?: boolean;
  ket?: string;
  galat?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-semibold">
        {label} {opsional && <span className="font-normal text-ink-soft">(opsional)</span>}
      </label>
      {children}
      <p id={`${id}-ket`} className={`mt-1.5 text-xs empty:hidden ${galat ? "text-[#c43a28]" : "text-ink-soft"}`}>
        {galat ?? ket}
      </p>
    </div>
  );
}

function BilahProgres({
  progres: { terkirim, total },
  selesai,
  tanpaBerkas,
}: {
  progres: Progres;
  selesai: boolean;
  tanpaBerkas: boolean;
}) {
  const persen = selesai ? 100 : Math.floor((terkirim / total) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <p role="status" className="font-semibold">
          {tanpaBerkas ? "Menyimpan perubahan…" : selesai ? "Berkas terkirim. Server sedang memeriksa dan menyimpannya…" : "Mengunggah berkas…"}
        </p>
        {!selesai && !tanpaBerkas && (
          <p className="shrink-0 text-ink-soft tabular-nums">
            {formatUkuran(terkirim)} dari {formatUkuran(total)}
          </p>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="Progres unggah"
        aria-valuenow={persen}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-line"
      >
        <div
          className={`h-full rounded-full bg-ink transition-[width] duration-200 ${selesai ? "motion-safe:animate-pulse" : ""}`}
          style={{ width: `${persen}%` }}
        />
      </div>
    </div>
  );
}

function Konfirmasi({ terkirim, ubah, onLagi }: { terkirim: Terkirim; ubah: boolean; onLagi: () => void }) {
  const judul = useRef<HTMLHeadingElement>(null);
  // form panjang diganti kotak pendek: bawa layar dan pembaca layar ke konfirmasinya
  useEffect(() => {
    judul.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <div className="rounded-2xl bg-white p-8 text-center shadow-[0_1px_2px_rgba(0,0,0,.05)]">
      <StatusPill status={terkirim.status} />
      <h2 ref={judul} tabIndex={-1} className="mt-4 text-xl font-bold outline-none!">
        {ubah ? "Perubahan tersimpan" : "Catatanmu sudah terkirim"}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">
        “{terkirim.judul}” untuk {terkirim.matkul}{" "}
        {terkirim.status === "Menunggu"
          ? "sedang menunggu ditinjau admin, jadi belum tampil ke publik. Begitu disetujui, catatanmu muncul di rak mata kuliahnya."
          : terkirim.status === "Disetujui"
            ? "sudah diperbarui dan tetap tampil ke publik."
            : "sudah diperbarui, tetapi belum tampil ke publik."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={onLagi}
          className="h-10 rounded-full border border-line px-5 text-sm font-semibold hover:border-ink"
        >
          {ubah ? "Ubah lagi" : "Unggah catatan lain"}
        </button>
        <Link href="/catatan-saya" className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-white">
          Lihat Catatan Saya
        </Link>
      </div>
    </div>
  );
}

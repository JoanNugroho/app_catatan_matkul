"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import type { ambilStatistikAdmin } from "@/lib/statistik";
import { GagalMuat, useData } from "./data-klien";

type Statistik = Awaited<ReturnType<typeof ambilStatistikAdmin>>;
type Hari = Statistik["trenHarian"][number];

const DATA = "var(--color-lampu)"; // satu warna untuk semua batang; identitasnya dari label
const JUDUL = "font-serif text-lg font-bold tracking-tight";
const angka = (n: number) => n.toLocaleString("id-ID");
const hariBulan = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });

/** Statistik 30 hari terakhir dan target konten v1.0 (SKPL-F-24, UC-13). */
export function StatistikAdmin() {
  const q = useData<Statistik>("/api/admin/statistik");
  const s = q.data;
  const id = useId();
  return (
    <section aria-labelledby={id} className="rounded-[4px] bg-malam p-4 text-kertas shadow-kertas sm:p-8">
      <h2 id={id} className="mb-6 text-[26px] leading-tight font-bold tracking-tight sm:text-[32px]">
        30 hari terakhir
      </h2>
      {q.gagal && !s ? (
        <GagalMuat pesan={q.gagal} muat={q.muat} />
      ) : !s ? (
        <div role="status" className="grid grid-cols-2 gap-6 xl:grid-cols-4">
          <span className="sr-only">Memuat statistik…</span>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[164px] animate-pulse rounded-[3px] bg-kertas/10" />
          ))}
        </div>
      ) : (
        <Isi s={s} />
      )}
    </section>
  );
}

function Isi({ s }: { s: Statistik }) {
  const { total, dalamPeriode } = s.catatanPerStatus;
  const status = (["Disetujui", "Menunggu", "Ditolak", "Disembunyikan", "Dihapus"] as const).map((k) => ({
    label: k,
    n: total[k],
    ket: `${angka(dalamPeriode[k])} dikirim dalam 30 hari terakhir`,
  }));
  return (
    <>
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:gap-x-10 xl:grid-cols-4">
        <Angka
          label="Pengguna baru"
          n={s.pengguna.baruDalamPeriode}
          sub={`${angka(s.pengguna.total)} pengguna seluruhnya`}
          tren={s.trenHarian}
          kolom="penggunaBaru"
        />
        <Angka
          label="Catatan masuk"
          n={dalamPeriode.semua}
          sub={`${angka(dalamPeriode.Disetujui)} sudah tampil`}
          tren={s.trenHarian}
          kolom="catatanBaru"
        />
        <Angka
          label="Unduhan"
          n={s.unduhan.dalamPeriode}
          sub={`${angka(s.unduhan.totalSepanjangWaktu)} sepanjang waktu`}
          tren={s.trenHarian}
          kolom="unduhan"
        />
        <Angka
          label="Laporan masuk"
          n={s.laporan.dalamPeriode.semua}
          sub={`${angka(s.laporan.total.Terbuka)} masih terbuka`}
          tren={s.trenHarian}
          kolom="laporanBaru"
        />
      </div>

      <div className="mt-10 grid gap-x-14 gap-y-10 border-t border-kertas/15 pt-8 xl:grid-cols-2">
        <div>
          <h3 className={JUDUL}>Target rilis v1.0</h3>
          <div className="mt-4 space-y-4">
            <Target
              label="Catatan disetujui"
              n={s.targetKonten.catatanDisetujui}
              target={s.targetKonten.targetCatatan}
            />
            <Target
              label="Mata kuliah yang punya catatan"
              n={s.targetKonten.matkulDenganCatatan}
              target={s.targetKonten.targetMatkul}
            />
          </div>
          <h3 className={`mt-10 ${JUDUL}`}>Catatan per status</h3>
          <Batang baris={status} />
        </div>
        <div>
          <h3 className={JUDUL}>Catatan disetujui per mata kuliah</h3>
          {s.catatanPerMatkul.length ? (
            <PerMatkul daftar={s.catatanPerMatkul} />
          ) : (
            <p className="mt-3 text-sm text-kertas-soft">Belum ada catatan yang disetujui.</p>
          )}
        </div>
      </div>

      <details className="mt-8 border-t border-kertas/15 pt-6 text-sm">
        <summary className="w-fit cursor-pointer font-semibold underline underline-offset-4">
          Lihat angka per hari
        </summary>
        <div className="mt-3 max-h-80 overflow-auto rounded-[3px] border border-kertas/15">
          <table className="w-full min-w-[460px] text-left tabular-nums">
            <thead className="sticky top-0 bg-malam-2 text-[13px]">
              <tr>
                {["Tanggal", "Pengguna baru", "Catatan masuk", "Unduhan", "Laporan masuk"].map((h) => (
                  <th key={h} scope="col" className="px-4 py-2.5 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.trenHarian.toReversed().map((h) => (
                <tr key={h.tanggal} className="border-t border-kertas/15">
                  <th scope="row" className="px-4 py-2 font-medium whitespace-nowrap">
                    {hariBulan(h.tanggal)}
                  </th>
                  {[h.penggunaBaru, h.catatanBaru, h.unduhan, h.laporanBaru].map((n, i) => (
                    <td key={i} className="px-4 py-2">
                      {angka(n)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

/** Angka utama dengan batang harian; arahkan kursor (atau sentuh) untuk melihat satu hari. */
function Angka({
  label,
  n,
  sub,
  tren,
  kolom,
}: {
  label: string;
  n: number;
  sub: string;
  tren: Hari[];
  kolom: Exclude<keyof Hari, "tanggal">;
}) {
  const [pilih, setPilih] = useState<number | null>(null);
  const maks = Math.max(1, ...tren.map((h) => h[kolom]));
  const hari = pilih === null ? null : tren[pilih];
  return (
    <div className="min-w-0">
      <p className="text-sm text-kertas-soft">{label}</p>
      <p className="mt-2 font-poster text-[44px] leading-none sm:text-[56px]">{angka(n)}</p>
      <div aria-hidden onPointerLeave={() => setPilih(null)} className="mt-4 flex h-12 items-end border-b border-kertas/25">
        {tren.map((h, i) => (
          <div
            key={h.tanggal}
            onPointerEnter={() => setPilih(i)}
            onPointerDown={() => setPilih(i)}
            className="flex h-full flex-1 items-end px-px"
          >
            <div
              className="w-full rounded-t-[2px]"
              style={{
                height: h[kolom] ? `${Math.max(6, (h[kolom] / maks) * 100)}%` : 0,
                background: DATA,
                opacity: hari && pilih !== i ? 0.35 : 1,
              }}
            />
          </div>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-kertas-soft">
        {hari ? (
          <>
            {hariBulan(hari.tanggal)}: <span className="font-semibold text-kertas">{angka(hari[kolom])}</span>
          </>
        ) : (
          sub
        )}
      </p>
    </div>
  );
}

function Target({ label, n, target }: { label: string; n: number; target: number }) {
  const tercapai = n >= target;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="flex items-center gap-1 tabular-nums">
          {tercapai && <CheckCircle weight="fill" className="text-lampu" aria-hidden />}
          <span className="font-semibold">{angka(n)}</span>
          <span className="text-kertas-soft">
            dari {angka(target)}
            {tercapai && <span className="sr-only">, tercapai</span>}
          </span>
        </span>
      </div>
      <div aria-hidden className="mt-2 h-2.5 overflow-hidden rounded-[2px] bg-kertas/15">
        <div
          className="h-full rounded-r-[2px]"
          style={{ width: `${Math.min(100, (n / target) * 100)}%`, background: DATA }}
        />
      </div>
    </div>
  );
}

function Batang({ baris }: { baris: { label: string; n: number; ket: string; href?: string }[] }) {
  const maks = Math.max(1, ...baris.map((b) => b.n));
  return (
    <ul className="mt-4 space-y-2.5">
      {baris.map((b) => (
        <li
          key={b.href ?? b.label}
          title={`${b.label}: ${b.ket}`}
          className="grid grid-cols-[minmax(0,9.5rem)_1fr] items-center gap-3 text-sm sm:grid-cols-[minmax(0,11rem)_1fr]"
        >
          {b.href ? (
            <Link href={b.href} className="truncate hover:underline">
              {b.label}
            </Link>
          ) : (
            <span className="truncate">{b.label}</span>
          )}
          <span className="flex items-center gap-2">
            {b.n > 0 && (
              <span
                aria-hidden
                className="h-3.5 rounded-r-[2px]"
                style={{ width: `calc((100% - 3rem) * ${b.n / maks})`, minWidth: 3, background: DATA }}
              />
            )}
            <span className="font-semibold tabular-nums">{angka(b.n)}</span>
            <span className="sr-only">, {b.ket}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function PerMatkul({ daftar }: { daftar: Statistik["catatanPerMatkul"] }) {
  const [semua, setSemua] = useState(false);
  return (
    <>
      <Batang
        baris={(semua ? daftar : daftar.slice(0, 8)).map((m) => ({
          label: m.nama,
          n: m.jumlahDisetujui,
          ket: `${m.kode}, ${angka(m.jumlahDalamPeriode)} di antaranya dalam 30 hari terakhir`,
          href: `/matkul/${m.slug}`,
        }))}
      />
      {daftar.length > 8 && (
        <button
          type="button"
          aria-expanded={semua}
          onClick={() => setSemua(!semua)}
          className="mt-4 text-sm font-semibold underline underline-offset-4"
        >
          {semua ? "Tampilkan 8 teratas" : `Tampilkan semua (${daftar.length})`}
        </button>
      )}
    </>
  );
}

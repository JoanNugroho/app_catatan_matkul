import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  MagnifyingGlass,
  NotePencil,
  UserCircle,
} from "@phosphor-icons/react/dist/ssr";
import { Hero } from "@/components/hero";
import { LampuLed } from "@/components/lampu-led";
import { Avatar } from "@/components/avatar";
import { IkonMatkulIcon } from "@/components/ikon-matkul";
import { Kerangka } from "@/components/kerangka";
import { formatAngka, formatTanggal } from "@/lib/format";
import { db } from "@/lib/db";
import { ambilLeaderboard } from "@/lib/leaderboard";
import { catatanTerbaru, catatanTerpopuler, daftarSemester, kontributorTeratas } from "@/lib/kueri";
import { palet } from "@/lib/warna";

export default function Home() {
  return (
    <>
      <Hero />
      {/* lanjutan suasana hero: ruang belajar malam, diterangi lampu meja */}
      <div className="bawah-hero relative isolate text-kertas">
        <LampuLed />
        <SeksiKomunitas />
        <SeksiCaraKerja />
        {/* di bawah #cara-kerja: isinya menyusul dari server, jadi tidak boleh menggeser tujuan tautan itu */}
        <Suspense>
          <SeksiSemester />
        </Suspense>
        <SeksiAjakan />
      </div>
    </>
  );
}

const miring = (deg: number) => ({ "--miring": `${deg}deg` }) as CSSProperties;

function JudulSeksi({ label, judul, sub }: { label: string; judul: string; sub: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="label-kertas inline-block -rotate-2 px-3 py-1.5 text-xs font-bold tracking-[0.14em] uppercase">
        {label}
      </span>
      <h2 className="mt-5 font-serif text-3xl font-bold tracking-tight text-balance text-kertas sm:text-[44px] sm:leading-[1.08]">
        {judul}
      </h2>
      <p className="mt-3 text-kertas-soft/80">{sub}</p>
    </div>
  );
}

/* ---------------- Komunitas ---------------- */

const MIRING_UNGGULAN = [-1.6, 1.1, -0.7];

function SeksiKomunitas() {
  return (
    <section id="catatan" className="relative scroll-mt-20 py-20 sm:py-28">
      <div className="relative mx-auto max-w-6xl px-5">
        <JudulSeksi
          label="Papan komunitas"
          judul="Paling disukai teman-teman"
          sub="Catatan unggulan, yang baru masuk, dan siapa yang paling rajin berbagi."
        />

        {/* catatan unggulan: lembar kertas bergaris yang ditempel selotip */}
        <div className="mt-16 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
          <Suspense
            fallback={MIRING_UNGGULAN.map((deg) => (
              <div key={deg} aria-hidden className="kertas-catatan h-[270px]" style={miring(deg)}>
                <span className="selotip" />
              </div>
            ))}
          >
            <CatatanUnggulan />
          </Suspense>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
          {/* baru masuk */}
          <div className="panel-malam min-w-0 p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold">Baru masuk</h3>
              <Link href="/matkul" className="text-sm font-semibold text-lampu hover:underline">
                Lihat semua
              </Link>
            </div>
            <Suspense fallback={<Kerangka jumlah={5} className="mt-3.5 h-[59px] bg-kertas/5" />}>
              <BaruMasuk />
            </Suspense>
          </div>

          {/* kontributor */}
          <div className="panel-malam flex min-w-0 flex-col p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold">Kontributor teratas</h3>
              <Link href="/leaderboard" className="text-sm font-semibold text-lampu hover:underline">
                Leaderboard
              </Link>
            </div>
            <div className="mt-3 mb-6">
              <Suspense fallback={<Kerangka jumlah={5} className="mb-1 h-[52px] bg-kertas/5" />}>
                <KontributorTeratas />
              </Suspense>
            </div>
            <Link href="/kirim" className="tombol-lampu mt-auto flex h-11 items-center justify-center gap-2 text-sm font-bold">
              <NotePencil weight="bold" aria-hidden /> Jadi kontributor
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

async function CatatanUnggulan() {
  await connection();
  const unggulan = await catatanTerpopuler(3);
  if (!unggulan.length) {
    return (
      <p className="text-center text-kertas-soft/80 md:col-span-3">
        Belum ada catatan yang terbit. Kirim catatanmu, jadi yang pertama di papan ini.
      </p>
    );
  }
  return unggulan.map((c, i) => {
    const { matkulDetail: m, penulisDetail: u } = c;
    return (
      <Link
        key={c.id}
        href={`/catatan/${c.id}`}
        className="kertas-catatan flex h-[270px] flex-col py-6 pr-6 pl-[68px] text-ink [overflow-wrap:anywhere]"
        style={miring(MIRING_UNGGULAN[i])}
      >
        <span aria-hidden className="selotip" />
        <span className="flex items-center gap-2 text-[11px] font-bold tracking-[0.1em] text-ink-soft uppercase">
          <span
            aria-hidden
            className="warna-hangat size-2.5 shrink-0 rounded-full"
            style={{ background: palet(m.warna).base }}
          />
          <span className="truncate">{m.nama}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">P{c.pertemuan}</span>
        </span>
        <h3 className="mt-3 line-clamp-3 font-serif text-[22px] leading-[1.15] font-bold tracking-tight">{c.judul}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-[28px] text-ink-soft">{c.ringkasan}</p>
        <span className="mt-auto flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <Avatar nama={u.nama} warna={u.warna} foto={u.foto} size="xs" />
            <span className="truncate">{u.nama}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-[#a6321f]">
            <Heart weight="fill" aria-hidden /> {c.disukai}
          </span>
        </span>
      </Link>
    );
  });
}

async function BaruMasuk() {
  await connection();
  const terbaru = await catatanTerbaru(5);
  if (!terbaru.length) return <p className="mt-3 text-sm text-kertas-soft/80">Belum ada catatan yang terbit.</p>;
  return (
    <ul className="mt-3 divide-y divide-kertas/10">
      {terbaru.map((c) => {
        const { matkulDetail: m, penulisDetail: u } = c;
        return (
          <li key={c.id} className="flex items-center gap-4 py-3.5">
            <span
              className="warna-hangat grid size-11 shrink-0 place-items-center rounded-[4px] text-kertas shadow-[3px_3px_0_rgb(0_0_0/0.3)]"
              style={{ background: palet(m.warna).base }}
            >
              <IkonMatkulIcon ikon={m.ikon} size={20} weight="bold" />
            </span>
            <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <Link href={`/catatan/${c.id}`} className="line-clamp-1 font-semibold text-kertas hover:text-lampu">
                {c.judul}
              </Link>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-kertas-soft/70">
                <span>{m.nama}</span>
                <span aria-hidden>·</span>
                <Link href={`/profil/${u.username}`} className="font-medium hover:text-kertas">
                  {u.nama}
                </Link>
              </p>
            </div>
            <span className="hidden shrink-0 text-xs text-kertas-soft/60 sm:block">{formatTanggal(c.tanggal)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Lima teratas bulan ini (SKPL-F-23, UI-01). Di awal bulan, sebelum ada yang masuk, dipakai yang sepanjang waktu. */
async function KontributorTeratas() {
  await connection();
  const bulanIni = await ambilLeaderboard(await db(), { batas: 5 });
  const peringkat = bulanIni.ok ? bulanIni.data.peringkat : [];
  const kontributor = peringkat.length
    ? peringkat
    : (await kontributorTeratas(5)).map((k) => ({ ...k, jumlahCatatan: k.stat.jumlah, jumlahRating: k.stat.disukai }));
  if (!kontributor.length) return <p className="text-sm text-kertas-soft/80">Belum ada kontributor.</p>;
  return (
    <>
      <p className="mb-2 px-2 text-xs text-kertas-soft/70">{peringkat.length ? "Bulan ini" : "Sepanjang waktu"}</p>
      <ol className="space-y-1">
        {kontributor.map((k, i) => (
          <li key={k.username}>
            <Link
              href={`/profil/${k.username}`}
              className="flex items-center gap-3 rounded-[4px] p-2 transition-colors hover:bg-kertas/5"
            >
              <span className="w-5 text-center font-serif text-base font-bold text-lampu">{i + 1}</span>
              <Avatar nama={k.nama} warna={k.warna} foto={k.foto} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-kertas">{k.nama}</span>
                <span className="block text-xs text-kertas-soft/70">
                  {k.jumlahCatatan} catatan · {formatAngka(k.jumlahRating)} bermanfaat
                </span>
              </span>
              <ArrowRight aria-hidden className="text-kertas-soft/50" />
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ---------------- Semester ---------------- */

/** Jalan pintas ke mata kuliah per semester (SKPL-F-09, UI-01). */
async function SeksiSemester() {
  await connection();
  const semester = await daftarSemester();
  if (!semester.length) return null;
  return (
    <section id="semester" className="relative border-t border-kertas/10 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5">
        <JudulSeksi label="Rak per semester" judul="Kamu semester berapa?" sub="Langsung ke mata kuliah di semestermu." />
        <ul className="mt-10 flex flex-wrap justify-center gap-x-4 gap-y-5">
          {semester.map((s) => (
            <li key={s.nomor}>
              <Link
                href={`/matkul?semester=${s.nomor}`}
                className="label-kertas label-nav inline-flex h-11 items-center px-5 text-sm font-bold"
              >
                Semester {s.nomor}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- Cara kerja ---------------- */

function SeksiCaraKerja() {
  const langkah = [
    {
      Icon: MagnifyingGlass,
      judul: "Pilih mata kuliah",
      teks: "Buka rak mata kuliahmu, lalu saring catatan per pertemuan atau kata kunci.",
    },
    {
      Icon: UserCircle,
      judul: "Cek penulisnya",
      teks: "Setiap catatan menampilkan profil pengirim: prodi, angkatan, dan catatan lainnya.",
    },
    {
      Icon: NotePencil,
      judul: "Kirim catatanmu",
      teks: "Unggah ringkasanmu. Kurator meninjau sebelum diberi tanda terverifikasi.",
    },
  ];
  const MIRING_IKON = [-4, 3, -2];
  return (
    <section id="cara-kerja" className="relative scroll-mt-20 border-t border-kertas/10 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5">
        <JudulSeksi
          label="Cara kerja"
          judul="Tiga langkah, tanpa ribet"
          sub="Tidak perlu grup chat berisi ratusan foto papan tulis lagi."
        />
        <ol className="relative mt-16 grid gap-12 md:grid-cols-3 md:gap-8">
          {/* garis putus-putus yang menyambung ketiga langkah */}
          <span
            aria-hidden
            className="absolute top-9 right-[17%] left-[17%] hidden border-t-2 border-dashed border-kertas/20 md:block"
          />
          {langkah.map(({ Icon, judul, teks }, i) => (
            <li key={judul} className="relative text-center">
              <span
                className="label-kertas relative mx-auto grid size-[72px] place-items-center rounded-full"
                style={{ rotate: `${MIRING_IKON[i]}deg` }}
              >
                <Icon size={30} weight="duotone" aria-hidden />
                <span className="absolute -top-1 -right-1 grid size-7 place-items-center rounded-full bg-lampu font-serif text-sm font-bold text-malam">
                  {i + 1}
                </span>
              </span>
              <h3 className="mt-6 font-serif text-xl font-bold text-kertas">{judul}</h3>
              <p className="mx-auto mt-2 max-w-[30ch] text-sm leading-relaxed text-kertas-soft/80">{teks}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------------- Ajakan: selembar kertas di bawah lampu ---------------- */

function SeksiAjakan() {
  return (
    <section className="relative px-5 pt-6 pb-24 sm:pb-28">
      <div
        className="kertas-catatan block mx-auto max-w-3xl py-14 pr-8 pl-[76px] text-center text-ink sm:pr-14"
        style={miring(-0.8)}
      >
        <span aria-hidden className="selotip" />
        <h2 className="font-serif text-3xl font-bold tracking-tight sm:text-[42px] sm:leading-[1.1]">
          Catatanmu rapi? <span className="font-brush font-normal text-lampu-tua">Bagikan!</span>
        </h2>
        <p className="mt-3 text-ink-soft">
          Satu catatan bisa menyelamatkan teman yang izin sakit minggu lalu.
        </p>
        <Link
          href="/kirim"
          className="label-adegan label-nav mt-8 inline-flex items-center gap-2 px-6 py-3 text-[15px] font-semibold"
        >
          Kirim catatan <ArrowUpRight weight="bold" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

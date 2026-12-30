import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { Hero } from "@/components/hero";
import { LampuLed } from "@/components/lampu-led";
import { Avatar } from "@/components/avatar";
import { KipasPoster } from "@/components/kipas-poster";
import { Kerangka } from "@/components/kerangka";
import { PosterCatatan, PosterLangkah, SampulCatatan } from "@/components/poster";
import { TeksBerjalan } from "@/components/teks-berjalan";
import { TumpukanLangkah } from "@/components/tumpukan-langkah";
import { formatAngka, formatTanggal } from "@/lib/format";
import { db } from "@/lib/db";
import { ambilLeaderboard } from "@/lib/leaderboard";
import { ringkasanSitus, catatanTerbaru, catatanTerpopuler, daftarSemester, kontributorTeratas } from "@/lib/kueri";
import { Podium } from "@/components/podium";
import { palet, type Warna } from "@/lib/warna";

export default function Home() {
  return (
    <>
      <Hero />
      {/* lanjutan suasana hero: ruang belajar malam, diterangi lampu meja */}
      <div className="bawah-hero relative isolate text-kertas">
        <LampuLed />
        <SeksiFavorit />
        <SeksiCaraKerja />
        {/* di bawah #cara-kerja: isinya menyusul dari server, jadi tidak boleh menggeser tujuan tautan itu */}
        <Suspense>
          <SeksiSemester />
        </Suspense>
        <div className="bg-kertas text-ink">
          <SeksiBaruMasuk />
          <Suspense>
            <SeksiAngka />
          </Suspense>
        </div>
        <SeksiKontributor />
        <SeksiAjakan />
      </div>
    </>
  );
}

function JudulSeksi({ judul, sub }: { judul: string; sub: string }) {
  return (
    <div className="mx-auto max-w-3xl px-5 text-center">
      <h2 className="font-serif text-[34px] leading-[1.05] font-bold tracking-tight text-balance sm:text-[56px]">{judul}</h2>
      <p className="mt-3 text-kertas-soft/80 sm:mt-4 sm:text-lg">{sub}</p>
    </div>
  );
}

/* ---------------- Terfavorit: kipas poster ---------------- */

function SeksiFavorit() {
  return (
    <section id="catatan" className="relative scroll-mt-20 pt-20 pb-24 sm:pt-28 sm:pb-32">
      <JudulSeksi judul="Paling disukai teman-teman" sub="Catatan yang paling banyak dibilang bermanfaat." />
      <div className="mt-10 overflow-x-clip sm:mt-14">
        <Suspense fallback={<KipasMemuat />}>
          <CatatanFavorit />
        </Suspense>
      </div>
    </section>
  );
}

/** Peringkat 1 di tengah, lalu bergantian ke kanan dan kiri. */
function dariTengah<T>(urut: T[]): T[] {
  return [...urut.filter((_, i) => i % 2 === 0).reverse(), ...urut.filter((_, i) => i % 2 === 1)];
}

async function CatatanFavorit() {
  await connection();
  const favorit = await catatanTerpopuler(11);
  if (!favorit.length) {
    return (
      <p className="px-5 text-center text-kertas-soft/80">
        Belum ada catatan yang terbit. Kirim catatanmu, jadi yang pertama di sini.
      </p>
    );
  }
  return (
    <KipasPoster
      label="Catatan yang paling disukai"
      mulaiTengah
      daftar={dariTengah(favorit).map((c, i) => ({
        href: `/catatan/${c.id}`,
        label: `${c.judul}, ${c.matkulDetail.nama} pertemuan ${c.pertemuan}, oleh ${c.penulisDetail.nama}, ${c.disukai} bermanfaat`,
        judul: c.judul,
        sub: `${c.penulisDetail.nama} · ${formatAngka(c.disukai)} bermanfaat`,
        warna: palet(c.matkulDetail.warna).dark,
        poster: <PosterCatatan c={c} varian={i} />,
      }))}
    />
  );
}

/** Tingginya sama dengan kipasnya, supaya bagian di bawahnya tidak bergeser. */
function KipasMemuat() {
  return (
    <div aria-hidden className="kipas overflow-hidden!">
      {[0, 1, 2].map((i) => (
        <div key={i} className="kipas-memuat" style={{ "--i": i - 1 } as CSSProperties}>
          <Kerangka className="aspect-[2/3] rounded-none! bg-kertas/10" />
        </div>
      ))}
    </div>
  );
}

/* ---------------- Cara kerja: poster bertumpuk ---------------- */

const LANGKAH = [
  {
    judul: "Pilih mata kuliah",
    teks: "Buka rak mata kuliahmu, lalu saring catatan per pertemuan atau kata kunci.",
    motif: { warna: "amber", ikon: "book", seed: "pilih", varian: 0 },
  },
  {
    judul: "Cek penulisnya",
    teks: "Setiap catatan menampilkan profil pengirim: prodi, angkatan, dan catatan lainnya.",
    motif: { warna: "blue", ikon: "chat", seed: "cek", varian: 2 },
  },
  {
    judul: "Kirim catatanmu",
    teks: "Unggah ringkasanmu. Admin meninjaunya dulu sebelum tampil untuk semua orang.",
    motif: { warna: "coral", ikon: "cursor", seed: "kirim", varian: 1 },
  },
] as const;

function SeksiCaraKerja() {
  return (
    <section id="cara-kerja" className="relative scroll-mt-20 py-20 sm:py-28">
      <JudulSeksi judul="Tiga langkah, tanpa ribet" sub="Tidak perlu grup chat berisi ratusan foto papan tulis lagi." />
      <div className="mx-auto mt-12 max-w-[1320px] px-5 sm:mt-16 sm:px-8">
        <TumpukanLangkah
          langkah={LANGKAH.map((l, i) => ({
            judul: l.judul,
            teks: l.teks,
            poster: <PosterLangkah nomor={i + 1} dari={LANGKAH.length} motif={l.motif} />,
          }))}
        />
      </div>
    </section>
  );
}

/* ---------------- Semester ---------------- */

const WARNA_SEMESTER: Warna[] = ["coral", "blue", "amber", "teal", "violet", "rose"];

/** Jalan pintas ke mata kuliah per semester (SKPL-F-09, UI-01). */
async function SeksiSemester() {
  await connection();
  const semester = await daftarSemester();
  if (!semester.length) return null;
  return (
    <section id="semester" className="relative py-20 sm:py-28">
      <JudulSeksi judul="Kamu semester berapa?" sub="Langsung ke mata kuliah di semestermu." />
      <ul className="mx-auto mt-10 grid max-w-[1320px] grid-cols-4 gap-3 px-5 sm:mt-14 sm:gap-5 sm:px-8 lg:grid-cols-8">
        {semester.map((s, i) => {
          const p = palet(WARNA_SEMESTER[i % WARNA_SEMESTER.length]);
          return (
            <li key={s.nomor}>
              <Link
                href={`/matkul?semester=${s.nomor}`}
                aria-label={`Semester ${s.nomor}`}
                className="ubin-semester relative block aspect-[2/3]"
                style={{ "--miring": `${i % 2 ? 2 : -2}deg` } as CSSProperties}
              >
                <span
                  className="poster grid! place-items-center"
                  style={i % 2 ? { background: p.dark, color: "#ffffff" } : { background: p.light, color: p.pekat }}
                >
                  <span className="font-poster text-[92cqw] leading-none">{s.nomor}</span>
                  <span className="poster-kusut" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------------- Baru masuk ---------------- */

function SeksiBaruMasuk() {
  return (
    <section className="mx-auto max-w-[1320px] px-5 pt-20 sm:px-8 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-serif text-[34px] leading-[1.05] font-bold tracking-tight sm:text-[56px]">Baru masuk</h2>
        <Link href="/cari" className="tombol-garis">
          Lihat semua catatan <ArrowRight weight="bold" aria-hidden />
        </Link>
      </div>
      <Suspense
        fallback={
          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            <Kerangka className="aspect-video rounded-none! bg-ink/10" />
            <div className="hidden gap-8 lg:grid lg:grid-cols-2">
              <Kerangka jumlah={4} className="aspect-video rounded-none! bg-ink/10" />
            </div>
          </div>
        }
      >
        <BaruMasuk />
      </Suspense>
    </section>
  );
}

/** Gaya poster kartunya; yang krem dilewati karena latarnya juga krem. */
const SAMPUL = [0, 2, 3, 0, 2];

async function BaruMasuk() {
  await connection();
  const terbaru = await catatanTerbaru(5);
  if (!terbaru.length) return <p className="mt-6 text-ink-soft">Belum ada catatan yang terbit.</p>;
  return (
    <ul className="mt-10 grid gap-x-8 gap-y-10 lg:grid-cols-4">
      {terbaru.map((c, i) => {
        const { matkulDetail: m, penulisDetail: u } = c;
        const besar = i === 0;
        return (
          <li key={c.id} className={besar ? "lg:col-span-2 lg:row-span-2" : "border-t border-ink/15 pt-6 lg:border-0 lg:pt-0"}>
            <Link
              href={`/catatan/${c.id}`}
              className={`group gap-5 ${besar ? "block" : "grid grid-cols-[2fr_3fr] items-start lg:block"}`}
            >
              <span className="block overflow-hidden">
                <SampulCatatan c={c} varian={SAMPUL[i]} className="transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
              </span>
              <span className={`block ${besar ? "mt-5" : "lg:mt-4"}`}>
                <span className="text-sm text-ink-soft">{formatTanggal(c.tanggal)}</span>
                <h3
                  className={`mt-1 font-serif font-bold tracking-tight text-balance decoration-2 underline-offset-4 group-hover:underline [overflow-wrap:anywhere] ${
                    besar ? "text-2xl leading-tight sm:text-[34px]" : "text-lg leading-snug"
                  }`}
                >
                  {c.judul}
                </h3>
                {besar && <span className="mt-2 line-clamp-2 max-w-[56ch] text-ink-soft">{c.ringkasan}</span>}
                <span className="mt-1.5 block text-sm text-ink-soft">
                  {m.nama} · {u.nama}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------- Angka situs: teks raksasa berjalan ---------------- */

async function SeksiAngka() {
  await connection();
  const [{ matkul, catatan, kontributor }, semester] = await Promise.all([ringkasanSitus(), daftarSemester()]);
  const a = {
    matkul: { angka: formatAngka(matkul), kata: "Mata kuliah" },
    catatan: { angka: formatAngka(catatan), kata: "Catatan" },
    orang: { angka: formatAngka(kontributor), kata: "Kontributor" },
    semester: { angka: String(semester.length), kata: "Semester" },
  };
  const kata = (k: string) => ({ kata: k });
  return (
    <section className="overflow-hidden py-24 sm:py-32">
      <TeksBerjalan
        ringkasan={`${a.matkul.angka} mata kuliah, ${a.catatan.angka} catatan, dan ${a.orang.angka} kontributor di ${a.semester.angka} semester.`}
        baris={[
          [a.matkul, a.catatan, kata("Belajar bareng")],
          [a.orang, a.semester, kata("Saling bantu")],
          [kata("Begadang secukupnya"), a.catatan, a.matkul],
          [kata("Gratis"), a.orang, kata("Dari mahasiswa")],
        ]}
      />
    </section>
  );
}

/* ---------------- Kontributor ---------------- */

const JUMLAH_KONTRIBUTOR = 5;

function SeksiKontributor() {
  return (
    <section className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-serif text-[34px] leading-[1.05] font-bold tracking-tight sm:text-[56px]">Kontributor teratas</h2>
        <Link href="/leaderboard" className="tombol-garis">
          Buka leaderboard <ArrowRight weight="bold" aria-hidden />
        </Link>
      </div>
      <Suspense fallback={<Kerangka className="mt-10 h-[620px] rounded-none! bg-kertas/5" />}>
        <KontributorTeratas />
      </Suspense>
    </section>
  );
}

/** Lima teratas bulan ini (SKPL-F-23, UI-01). Selama bulan ini belum sampai lima orang, dipakai yang sepanjang waktu. */
async function KontributorTeratas() {
  await connection();
  const bulanIni = await ambilLeaderboard(await db(), { batas: JUMLAH_KONTRIBUTOR });
  const peringkat = bulanIni.ok ? bulanIni.data.peringkat : [];
  const cukup = peringkat.length >= JUMLAH_KONTRIBUTOR;
  const kontributor = cukup
    ? peringkat
    : (await kontributorTeratas(JUMLAH_KONTRIBUTOR)).map((k) => ({ ...k, jumlahCatatan: k.stat.jumlah, jumlahRating: k.stat.disukai }));
  if (!kontributor.length) return <p className="mt-6 text-kertas-soft/80">Belum ada kontributor.</p>;
  return (
    <>
      <p className="mt-3 text-kertas-soft/80">{cukup ? "Bulan ini" : "Sepanjang waktu"}</p>
      <div className="mt-10 sm:mt-14">
        <Podium
          juara={kontributor.slice(0, 3).map((k) => ({
            ...k,
            nilai: formatAngka(k.jumlahRating),
            satuan: "bermanfaat",
            rincian: `${k.jumlahCatatan} catatan`,
          }))}
        />
      </div>
      {kontributor.length > 3 && (
        <ol start={4} className="border-b border-kertas/15">
          {kontributor.slice(3).map((k, i) => (
            <li key={k.username} className="border-t border-kertas/15">
              <Link href={`/profil/${k.username}`} className="baris-peringkat">
                <span className="w-[1.1em] shrink-0 font-poster text-[40px] leading-none text-lampu sm:text-[56px]">{i + 4}</span>
                <Avatar warna={k.warna} foto={k.foto} size="md" />
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-6">
                  <span className="block truncate font-serif text-xl font-bold sm:text-[28px]">{k.nama}</span>
                  <span className="block shrink-0 text-sm text-kertas-soft/80 sm:text-base">
                    {k.jumlahCatatan} catatan · {formatAngka(k.jumlahRating)} bermanfaat
                  </span>
                </span>
                <ArrowUpRight size={22} aria-hidden className="hidden shrink-0 text-lampu sm:block" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/* ---------------- Ajakan ---------------- */

function SeksiAjakan() {
  return (
    <section className="px-5 pb-10 sm:px-8 sm:pb-14">
      <div className="relative mx-auto flex max-w-[1376px] flex-col items-start justify-between gap-16 overflow-hidden bg-lampu p-7 text-malam sm:min-h-[460px] sm:p-12">
        <h2 className="relative font-serif text-[44px] leading-[1.02] font-bold tracking-tight sm:text-[84px]">
          Catatanmu rapi?
          <br />
          Bagikan.
        </h2>
        <div className="relative flex w-full flex-wrap items-end justify-between gap-6">
          <p className="max-w-[34ch] text-lg font-medium">Satu catatan bisa menyelamatkan teman yang izin sakit minggu lalu.</p>
          <Link href="/kirim" className="label-adegan label-nav inline-flex items-center gap-2 px-7 py-4 text-base font-semibold">
            Kirim catatan <ArrowUpRight weight="bold" aria-hidden />
          </Link>
        </div>
        <span aria-hidden className="poster-kusut opacity-40!" />
      </div>
    </section>
  );
}

import type { Metadata } from "next";
import { cache, type CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  BookOpenText,
  CalendarBlank,
  GraduationCap,
  Heart,
  Buildings,
} from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { Paginasi } from "@/components/paginasi";
import { PosterCatatan } from "@/components/poster";
import { RakBadge } from "@/components/rak-badge";
import { TabelCatatan } from "@/components/tabel-catatan";
import { TeksBerjalan } from "@/components/teks-berjalan";
import { JUDUL_TIDAK_DITEMUKAN } from "@/components/tidak-ditemukan";
import { Ring, SectionTitle } from "@/components/ui";
import { formatAngka, formatTanggal } from "@/lib/format";
import { penggunaSaatIni } from "@/lib/auth";
import { potongHalaman } from "@/lib/cari";
import { badgeProfil, catatanByPenulis, getPengguna, statistikPengguna } from "@/lib/kueri";

/** Dipakai metadata dan halamannya, tetapi hanya sekali ke database per permintaan. */
const muatPengguna = cache(async (username: string) => {
  await connection();
  return getPengguna(username);
});

export async function generateMetadata({
  params,
}: PageProps<"/profil/[username]">): Promise<Metadata> {
  const { username } = await params;
  const u = await muatPengguna(username);
  return u
    ? { title: `${u.nama} · Profil`, description: u.bio || `Catatan kuliah dari ${u.nama}.` }
    : { title: JUDUL_TIDAK_DITEMUKAN };
}

export default async function ProfilPage({
  params,
  searchParams,
}: PageProps<"/profil/[username]">) {
  const { username } = await params;
  const u = await muatPengguna(username);
  if (!u) notFound();

  const [semua, st, badge, saya] = await Promise.all([
    catatanByPenulis(username),
    statistikPengguna(username),
    badgeProfil(username),
    penggunaSaatIni(),
  ]);
  const milikSaya = saya?.username === username;
  const hal = potongHalaman(semua, (await searchParams).halaman);
  const rak = [...semua].sort((a, b) => b.disukai - a.disukai).slice(0, 3);
  const aktifDi = [...new Map(semua.map((c) => [c.matkul, c.matkulDetail])).values()]
    .map((m) => {
      const n = semua.filter((c) => c.matkul === m.slug).length;
      return { m, n, persen: Math.round((n / semua.length) * 100) };
    })
    .sort((a, b) => b.n - a.n);

  // akun lama bisa belum mengisi prodi atau angkatan
  const prodi = [u.prodi, u.angkatan > 0 && `angkatan ${u.angkatan}`].filter(Boolean).join(", ");
  const statistik = [
    { n: String(st.jumlah), l: "catatan" },
    { n: formatAngka(st.dibaca), l: "dibaca" },
    { n: formatAngka(st.disukai), l: "bermanfaat" },
  ];

  return (
    <div className="halaman-malam">
      <header className="mx-auto max-w-[1320px] px-5 pt-10 pb-14 sm:px-8 sm:pt-14 sm:pb-16">
        <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-10">
          <Avatar nama={u.nama} warna={u.warna} foto={u.foto} size="xl" className="shrink-0" />
          <div className="min-w-0">
            {st.jumlah > 0 && (
              <span className="label-kertas inline-block -rotate-2 px-3 py-1 text-sm font-bold">Kontributor</span>
            )}
            <h1 className="mt-3 text-[40px] leading-[1.02] font-bold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-[64px] lg:text-[84px]">
              {u.nama}
            </h1>
            {prodi && <p className="mt-3 text-kertas-soft sm:text-lg">{prodi}</p>}
          </div>
        </div>
        <div className="mt-10 flex flex-wrap items-end justify-between gap-x-12 gap-y-8">
          <dl className="flex flex-wrap gap-x-10 gap-y-6">
            {statistik.map((x) => (
              <div key={x.l} className="flex flex-col-reverse">
                <dt className="mt-2 text-sm text-kertas-soft/85">{x.l}</dt>
                <dd className="font-poster text-[52px] leading-none sm:text-[72px]">{x.n}</dd>
              </div>
            ))}
          </dl>
          {milikSaya && (
            <nav aria-label="Akunmu" className="flex flex-wrap gap-3">
              {[
                { href: "/catatan-saya", label: "Catatan saya" },
                { href: "/akun", label: "Pengaturan akun" },
                { href: "/notifikasi", label: "Notifikasi" },
              ].map((t) => (
                <Link key={t.href} href={t.href} className="tombol-garis text-sm">
                  {t.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>
      {aktifDi.length > 0 && (
        <div className="overflow-hidden pb-14 text-lampu sm:pb-20">
          <TeksBerjalan
            ringkasan={`Menulis catatan di ${aktifDi.map((a) => a.m.nama).join(", ")}.`}
            baris={[aktifDi.map(({ m, n }) => ({ angka: String(n), kata: m.nama }))]}
          />
        </div>
      )}

      <div className="min-h-[45vh] bg-kertas text-ink">
        {/* ---------- isi ---------- */}
        <div className="mx-auto grid max-w-[1320px] gap-14 px-5 pt-14 pb-24 sm:px-8 sm:pt-20 sm:pb-32 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-14">
            <section>
              <SectionTitle title="Paling disukai" />
              {rak.length ? (
                <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 sm:gap-x-7">
                  {rak.map((c, i) => (
                    // di HP hanya dua supaya barisnya penuh; sisanya ada di "Semua catatan"
                    <li key={c.id} className="max-sm:nth-3:hidden">
                      <Link href={`/catatan/${c.id}`} className="group block">
                        <span
                          aria-hidden
                          className="ubin-semester relative block aspect-[2/3]"
                          style={{ "--miring": `${[-1.5, 1, -1][i]}deg` } as CSSProperties}
                        >
                          <PosterCatatan c={c} varian={[0, 2, 3][i]} />
                        </span>
                        <span className="mt-4 block font-serif leading-snug font-bold underline-offset-4 group-hover:underline [overflow-wrap:anywhere]">
                          {c.judul}
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                          <Heart weight="fill" className="text-[#c43a28]" aria-hidden /> {formatAngka(c.disukai)} bermanfaat
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  judul="Belum ada catatan"
                  teks={`${u.nama.split(" ")[0]} belum membagikan catatan.`}
                />
              )}
            </section>

            {semua.length > 0 && (
              <section id="semua-catatan" className="scroll-mt-24">
                <SectionTitle title={`Semua catatan (${semua.length})`} />
                <div className="rounded-2xl bg-lembar px-5 py-2 shadow-kertas">
                  <TabelCatatan daftar={hal.data} nomorAwal={semua.length - hal.mulai} tampilkanPenulis={false} />
                </div>
                <Paginasi
                  halaman={hal.halaman}
                  total={hal.total}
                  href={(n) => `/profil/${u.username}${n > 1 ? `?halaman=${n}` : ""}#semua-catatan`}
                />
              </section>
            )}
          </div>

          <div className="min-w-0 space-y-14">
            <RakBadge badge={badge} milikSaya={milikSaya} />
            <section hidden={!aktifDi.length}>
              <SectionTitle title="Aktif di mata kuliah" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {aktifDi.slice(0, 4).map(({ m, n, persen }) => (
                  <Link
                    key={m.slug}
                    href={`/matkul/${m.slug}`}
                    className="rounded-2xl bg-lembar p-4 shadow-kertas transition-transform duration-300 ease-out hover:-translate-y-1"
                  >
                    <p className="line-clamp-1 text-sm font-bold">{m.nama}</p>
                    <p className="text-xs text-muted">{m.dosen || m.prodi}</p>
                    <div className="mt-3 flex items-end justify-between">
                      <span className="inline-flex items-center gap-1 rounded-md bg-canvas px-2 py-1 text-xs font-semibold">
                        <BookOpenText aria-hidden /> {n} catatan
                      </span>
                      <Ring
                        value={persen}
                        warna={m.warna}
                        label={`${persen}% dari catatan ${u.nama}`}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            <section>
              <SectionTitle title="Tentang" />
              <div className="rounded-2xl bg-lembar p-5 shadow-kertas">
                {u.bio && <p className="mb-4 text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{u.bio}</p>}
                <ul className="space-y-2 text-sm">
                  {prodi && (
                    <li className="flex items-center gap-2.5">
                      <GraduationCap className="text-muted" size={18} aria-hidden />
                      {prodi}
                    </li>
                  )}
                  {u.kampus && (
                    <li className="flex items-center gap-2.5">
                      <Buildings className="text-muted" size={18} aria-hidden />
                      {u.kampus}
                    </li>
                  )}
                  <li className="flex items-center gap-2.5">
                    <CalendarBlank className="text-muted" size={18} aria-hidden />
                    Bergabung {formatTanggal(u.bergabung)}
                  </li>
                </ul>
                {st.jumlah > 0 && (
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-canvas p-3">
                    <span className="text-sm">
                      <span className="font-bold">{st.terverifikasi}</span>
                      <span className="text-ink-soft"> dari {st.jumlah} catatan terverifikasi</span>
                    </span>
                    <Ring value={st.persenVerif} warna="teal" />
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

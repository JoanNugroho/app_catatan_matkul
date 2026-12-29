import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  CalendarBlank,
  CaretRight,
  DownloadSimple,
  Eye,
  Heart,
} from "@phosphor-icons/react/dist/ssr";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { IsiCatatan } from "@/components/isi-catatan";
import { Sparkle } from "@/components/pastel";
import { PenampilBerkas } from "@/components/penampil-berkas";
import { TombolBermanfaat } from "@/components/tombol-bermanfaat";
import { TombolLapor } from "@/components/tombol-lapor";
import { TombolUnduh } from "@/components/tombol-unduh";
import { StatusPill } from "@/components/ui";
import { JUDUL_TIDAK_DITEMUKAN } from "@/components/tidak-ditemukan";
import { penggunaSaatIni } from "@/lib/auth";
import { pratinjauTamuDiizinkan } from "@/lib/berkas";
import { formatAngka, formatTanggal, formatUkuran } from "@/lib/format";
import { catatanByMatkul, getCatatan, getPengguna, statistikPengguna, sudahMenilai } from "@/lib/kueri";
import { urlMasuk } from "@/lib/lanjut";
import { palet } from "@/lib/warna";

/**
 * Yang belum disetujui hanya terbuka untuk penulisnya dan admin (AB-02).
 * Dipakai metadata dan halamannya, tetapi hanya sekali ke database per permintaan.
 */
const muatCatatan = cache(async (id: string) => {
  await connection();
  const u = await penggunaSaatIni();
  return { c: await getCatatan(id, u), saya: u };
});

export async function generateMetadata({
  params,
}: PageProps<"/catatan/[id]">): Promise<Metadata> {
  const { id } = await params;
  const { c } = await muatCatatan(id);
  return c ? { title: c.judul, description: c.ringkasan } : { title: JUDUL_TIDAK_DITEMUKAN };
}

const SARAN = "laporkan catatan ini supaya admin bisa memeriksanya";

export default async function CatatanPage({
  params,
}: PageProps<"/catatan/[id]">) {
  const { id } = await params;
  const { c, saya } = await muatCatatan(id);
  if (!c) notFound();

  const { berkas } = c;
  const masuk = Boolean(saya);
  const keMasuk = urlMasuk(`/catatan/${c.id}`);
  const milikSaya = saya?.username === c.penulis;
  const bolehPratinjau = masuk || pratinjauTamuDiizinkan(); // aturan yang sama dengan API-nya (AB-06)
  // catatan berkas tanpa deskripsi memakai judulnya sebagai ringkasan: tidak perlu ditulis dua kali
  const keterangan = c.deskripsi || (c.ringkasan === c.judul ? "" : c.ringkasan);
  const m = c.matkulDetail;
  const p = palet(m.warna);
  const [penulis, st, semuaDiMatkul, sudah] = await Promise.all([
    getPengguna(c.penulis),
    statistikPengguna(c.penulis),
    catatanByMatkul(m.slug),
    saya ? sudahMenilai(c.id, saya.id) : false,
  ]);
  const u = penulis!; // dijamin ada oleh foreign key
  const lain = semuaDiMatkul.filter((x) => x.id !== c.id).slice(0, 4);

  return (
    <div className="bg-canvas pb-20">
      <div className="mx-auto max-w-6xl px-5 pt-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-ink-soft">
          <Link href="/matkul" className="hover:text-ink">
            Mata kuliah
          </Link>
          <CaretRight size={12} aria-hidden />
          <Link href={`/matkul/${m.slug}`} className="hover:text-ink">
            {m.nama}
          </Link>
          <CaretRight size={12} aria-hidden />
          <span className="text-ink">Pertemuan {c.pertemuan}</span>
        </nav>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <article className="min-w-0 overflow-hidden rounded-[24px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.05)]">
            <header
              className="relative overflow-hidden px-6 pt-8 pb-7 sm:px-10"
              style={{ background: p.soft }}
            >
              <div className="relative z-10 max-w-2xl sm:pr-32">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wider text-white"
                    style={{ background: p.dark }}
                  >
                    {m.kode} · P{c.pertemuan}
                  </span>
                  <StatusPill status={c.status} />
                </div>
                <h1 className="mt-4 text-[28px] leading-tight font-extrabold tracking-tight sm:text-4xl [overflow-wrap:anywhere]">
                  {c.judul}
                </h1>
                {keterangan && (
                  <p className="mt-3 whitespace-pre-line text-ink-soft [overflow-wrap:anywhere]">{keterangan}</p>
                )}
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-soft">
                  <Link
                    href={`/profil/${u.username}`}
                    className="flex items-center gap-2 font-semibold text-ink hover:underline [overflow-wrap:anywhere]"
                  >
                    <Avatar nama={u.nama} warna={u.warna} foto={u.foto} size="xs" />
                    {u.nama}
                  </Link>
                  <span className="flex items-center gap-1.5">
                    <CalendarBlank aria-hidden /> {formatTanggal(c.tanggal)}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Eye aria-hidden /> {formatAngka(c.dibaca)} dibaca
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Heart aria-hidden weight="fill" className="text-[#e5483b]" />
                    {formatAngka(c.disukai)} bermanfaat
                  </span>
                  {berkas && (
                    <span className="flex items-center gap-1.5">
                      <DownloadSimple aria-hidden /> {formatAngka(c.jumlahUnduhan)} unduhan
                    </span>
                  )}
                </div>
              </div>
              <Sparkle
                className="pointer-events-none absolute top-8 right-10 hidden size-16 sm:block"
                color={p.light}
              />
              <Sparkle
                className="pointer-events-none absolute right-28 bottom-8 hidden size-7 sm:block"
                color={p.base}
              />
            </header>

            <div className="px-6 py-8 sm:px-10">
              <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <p className="text-sm text-ink-soft sm:pt-3">
                  Semester {c.semester}
                  {c.tahunAjaran && ` · Tahun ajaran ${c.tahunAjaran}`}
                </p>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  {milikSaya && (
                    <Link
                      href={`/catatan/${c.id}/ubah`}
                      className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-5 text-sm font-semibold hover:border-ink"
                    >
                      Ubah catatan
                    </Link>
                  )}
                  {!milikSaya && c.status === "Disetujui" && (
                    <TombolBermanfaat key={`${c.id}-${saya?.id}`} id={c.id} jumlah={c.disukai} sudah={sudah} masuk={masuk} />
                  )}
                  {berkas && masuk && <TombolUnduh id={c.id} {...berkas} saran={SARAN} />}
                  {berkas && !masuk && bolehPratinjau && (
                    <Link
                      href={keMasuk}
                      className="flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-black"
                    >
                      Masuk untuk mengunduh
                    </Link>
                  )}
                </div>
              </div>
              {berkas && (
                <>
                  {bolehPratinjau ? (
                    <div className="-mx-4 sm:mx-0">
                      <PenampilBerkas key={c.id} id={c.id} judul={c.judul} {...berkas} saran={SARAN} />
                    </div>
                  ) : (
                    <EmptyState
                      judul="Masuk untuk membuka berkasnya"
                      teks={`Pratinjau dan unduhan ${berkas.tipe.toUpperCase()} ini (${formatUkuran(berkas.ukuran)}) hanya untuk pengguna yang sudah masuk. Belum punya akun? Buat dulu, gratis.`}
                      aksi={
                        <div className="flex flex-wrap justify-center gap-3">
                          <Link href={keMasuk} className="rounded-full border border-ink bg-ink px-5 py-2.5 text-sm font-semibold text-white">
                            Masuk
                          </Link>
                          <Link
                            href="/daftar"
                            className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink"
                          >
                            Buat akun
                          </Link>
                        </div>
                      }
                    />
                  )}
                </>
              )}
              <IsiCatatan isi={c.isi} aksen={p.base} />

              <ul className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6 empty:hidden">
                {c.tag.map((t) => (
                  <li
                    key={t}
                    className="rounded-full border border-line px-3 py-1 text-xs font-medium text-ink-soft"
                  >
                    #{t}
                  </li>
                ))}
              </ul>
            </div>
          </article>

          <aside className="min-w-0 space-y-5 [overflow-wrap:anywhere]">
            {/* kartu penulis */}
            <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_1px_2px_rgba(0,0,0,.05)]">
              <div className="h-16 bg-ink" />
              <div className="-mt-8 px-5 pb-5">
                <Avatar nama={u.nama} warna={u.warna} foto={u.foto} size="lg" ring />
                <p className="mt-3 text-xs font-semibold tracking-wider text-muted">
                  DITULIS OLEH
                </p>
                <p className="text-lg font-bold">{u.nama}</p>
                <p className="text-sm text-ink-soft">
                  {[u.prodi, u.angkatan > 0 && `Angkatan ${u.angkatan}`].filter(Boolean).join(" · ")}
                </p>
                {u.bio && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{u.bio}</p>}
                <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-center">
                  {[
                    { n: st.jumlah, l: "catatan" },
                    { n: formatAngka(st.dibaca), l: "dibaca" },
                    { n: formatAngka(st.disukai), l: "bermanfaat" },
                  ].map((x) => (
                    <div key={x.l} className="flex flex-col-reverse">
                      <dt className="text-[11px] text-muted">{x.l}</dt>
                      <dd className="font-extrabold">{x.n}</dd>
                    </div>
                  ))}
                </dl>
                <Link
                  href={`/profil/${u.username}`}
                  className="mt-4 flex min-h-10 items-center justify-center rounded-full bg-ink px-4 py-2 text-center text-sm font-semibold text-white hover:bg-black"
                >
                  Lihat profil {u.nama.split(" ")[0]}
                </Link>
              </div>
            </div>

            {!milikSaya && <TombolLapor catatan={c.id} masuk={masuk} />}

            {lain.length > 0 && (
              <div className="rounded-[24px] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,.05)]">
                <h2 className="font-bold">Lainnya di {m.nama}</h2>
                <ul className="mt-3 space-y-1">
                  {lain.map((x) => (
                    <li key={x.id}>
                      <Link
                        href={`/catatan/${x.id}`}
                        className="flex gap-3 rounded-lg p-2 hover:bg-canvas"
                      >
                        <span
                          className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md text-[11px] font-bold"
                          style={{ background: p.soft, color: p.dark }}
                        >
                          {x.pertemuan}
                        </span>
                        <span className="min-w-0 text-sm leading-snug font-medium">
                          {x.judul}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

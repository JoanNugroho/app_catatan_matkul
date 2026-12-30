import { Suspense, type CSSProperties } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { NotePencil } from "@phosphor-icons/react/dist/ssr";
import { formatAngka } from "@/lib/format";
import { matkulPopuler, ringkasanSitus } from "@/lib/kueri";
import { Kerangka } from "./kerangka";
import { JamIndonesia, PanggungFooter } from "./panggung-footer";

const KOLOM = [
  {
    judul: "Jelajahi",
    tautan: [
      { href: "/matkul", label: "Mata kuliah" },
      { href: "/cari", label: "Cari catatan" },
      { href: "/leaderboard", label: "Leaderboard" },
      { href: "/kontributor", label: "Kontributor" },
    ],
  },
  {
    judul: "Ikut berbagi",
    tautan: [
      { href: "/kirim", label: "Kirim catatan" },
      { href: "/catatan-saya", label: "Catatan saya" },
      { href: "/#cara-kerja", label: "Cara kerja" },
      { href: "/syarat", label: "Syarat dan ketentuan" },
    ],
  },
];

export function Footer() {
  return (
    <PanggungFooter>
      <div className="mx-auto max-w-[1440px] px-5 pt-12 sm:px-8 sm:pt-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="max-w-sm">
            <p className="font-serif text-xl font-bold">Dibuat untuk belajar bareng</p>
            <p className="mt-2 text-sm leading-relaxed text-kertas-soft/80">
              Catatan kuliah dari mahasiswa, dirapikan per mata kuliah dan per pertemuan.
            </p>
            <Link
              href="/kirim"
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-[3px] bg-lampu px-4 text-sm font-semibold text-malam transition-colors hover:bg-kertas"
            >
              <NotePencil weight="bold" aria-hidden /> Kirim catatan
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
            {KOLOM.map((k) => (
              <Kolom key={k.judul} judul={k.judul}>
                {k.tautan.map((t) => (
                  <Tautan key={t.href} {...t} />
                ))}
              </Kolom>
            ))}
            <Kolom judul="Paling banyak catatan" className="col-span-2 sm:col-span-1 [&_ul]:grid [&_ul]:grid-cols-2 [&_ul]:gap-x-6 sm:[&_ul]:block">
              <Suspense fallback={<TautanMemuat />}>
                <TautanPopuler />
              </Suspense>
            </Kolom>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-kertas/15 py-3.5 text-[13px] text-kertas-soft/85">
          <p className="flex items-center gap-2.5">
            <span aria-hidden className="kaki-titik" />
            <span className="kaki-status">
              <Suspense fallback="Menghitung catatan…">
                <JumlahCatatan />
              </Suspense>
            </span>
          </p>
          <JamIndonesia />
        </div>

        <Link href="/" aria-label="Camat, ke beranda" className="tulisan mt-6 sm:mt-10">
          <span aria-hidden className="tulisan-baris">
            {[..."CAMAT"].map((h, i) => (
              <span key={i} className="huruf" style={{ "--i": i } as CSSProperties}>
                <span className="huruf-lantai">
                  <span className="huruf-naik">
                    <span className="huruf-kilau">{h}</span>
                  </span>
                </span>
                <span className="huruf-pantul">
                  <span>{h}</span>
                </span>
              </span>
            ))}
          </span>
        </Link>

        <p className="pb-6 text-[13px] text-kertas-soft/80">© 2026 Camat</p>
      </div>
    </PanggungFooter>
  );
}

function Kolom({ judul, className, children }: { judul: string; className?: string; children: React.ReactNode }) {
  return (
    <nav aria-label={judul} className={className}>
      <p className="text-[13px] text-kertas-soft/70">{judul}</p>
      <ul className="mt-1.5 text-[15px] font-medium">{children}</ul>
    </nav>
  );
}

function Tautan({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <Link href={href} className="garis-tautan inline-block py-1.5">
        {label}
      </Link>
    </li>
  );
}

async function TautanPopuler() {
  await connection();
  return (await matkulPopuler(4)).map((m) => <Tautan key={m.slug} href={`/matkul/${m.slug}`} label={m.nama} />);
}

async function JumlahCatatan() {
  await connection();
  const { catatan, kontributor } = await ringkasanSitus();
  return catatan ? `${formatAngka(catatan)} catatan dari ${formatAngka(kontributor)} kontributor siap dibaca` : "Belum ada catatan. Jadilah yang pertama mengirim";
}

function TautanMemuat() {
  return ["w-40", "w-28", "w-36", "w-32"].map((lebar) => (
    <li key={lebar} aria-hidden className="py-2">
      <Kerangka className={`h-4 bg-kertas/10 ${lebar}`} />
    </li>
  ));
}

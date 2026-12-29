import { inisial } from "@/lib/format";
import { palet, type Warna } from "@/lib/warna";

const UKURAN = {
  xs: "size-7 text-[10px]",
  sm: "size-9 text-xs",
  md: "size-12 text-sm",
  lg: "size-16 text-lg",
  xl: "size-28 text-3xl sm:size-32",
} as const;

export function Avatar({
  nama,
  warna,
  foto,
  size = "md",
  ring = false,
  className = "",
}: {
  nama: string;
  warna: Warna;
  /** URL foto profil; tanpa foto, inisialnya yang tampil. */
  foto?: string | null;
  size?: keyof typeof UKURAN;
  ring?: boolean;
  className?: string;
}) {
  const p = palet(warna);
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-white ${UKURAN[size]} ${ring ? "ring-4 ring-white" : ""} ${className}`}
      style={{
        background: `linear-gradient(140deg, ${p.light} 0%, ${p.base} 55%, ${p.dark} 100%)`,
      }}
    >
      <svg
        className="absolute inset-0 size-full opacity-25"
        viewBox="0 0 40 40"
        preserveAspectRatio="none"
      >
        <circle cx="34" cy="6" r="10" fill="#fff" />
        <path d="M0 40 L0 26 A14 14 0 0 1 14 40 Z" fill="#fff" />
      </svg>
      <span className="relative">{inisial(nama)}</span>
      {foto && (
        // eslint-disable-next-line @next/next/no-img-element -- sudah dikecilkan saat diunggah, dan alamatnya punya ?v= yang tidak diterima pengoptimal gambar Next
        <img src={foto} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      )}
    </span>
  );
}

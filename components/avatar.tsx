import { palet, type Warna } from "@/lib/warna";
import { BolaMata } from "./bola-mata";

const UKURAN = {
  mini: "size-5",
  xs: "size-7",
  sm: "size-9",
  md: "size-12",
  lg: "size-16",
  xl: "size-28 sm:size-32",
  podium: "size-16 sm:size-24",
  juara: "size-20 sm:size-32",
} as const;

/** Ikon profil: foto pengguna, atau bola sewarna profilnya dengan mata yang melirik ke kursor. Namanya selalu tertulis di dekatnya. */
export function Avatar({
  warna,
  foto,
  size = "md",
  ring = false,
  className = "",
}: {
  warna: Warna;
  /** URL foto profil; tanpa foto, bola bermata yang tampil. */
  foto?: string | null;
  size?: keyof typeof UKURAN;
  ring?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`relative inline-block shrink-0 overflow-hidden rounded-full ${UKURAN[size]} ${ring ? "ring-4 ring-white" : ""} ${className}`}
      style={{ background: palet(warna).base }}
    >
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element -- sudah dikecilkan saat diunggah, dan alamatnya punya ?v= yang tidak diterima pengoptimal gambar Next
        <img src={foto} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      ) : (
        <BolaMata besar={size === "mini" || size === "xs" || size === "sm"} />
      )}
    </span>
  );
}

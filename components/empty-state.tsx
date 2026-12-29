import { Sparkle } from "./pastel";

export function EmptyState({
  judul,
  teks,
  aksi,
  className = "",
  tingkat: Judul = "p",
}: {
  judul: string;
  teks: string;
  aksi?: React.ReactNode;
  className?: string;
  tingkat?: "p" | "h1";
}) {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl border border-dashed border-[#d8d6d0] bg-white/60 px-6 py-12 text-center ${className}`}
    >
      <div className="relative h-16 w-20" aria-hidden>
        <Sparkle className="absolute top-0 left-3 size-11" color="#38cbf3" />
        <Sparkle className="absolute right-0 bottom-0 size-7" color="#f3b4bd" />
      </div>
      <Judul className="mt-5 font-bold">{judul}</Judul>
      <p className="mt-1 max-w-sm text-sm text-ink-soft [overflow-wrap:anywhere]">{teks}</p>
      {aksi && <div className="mt-5">{aksi}</div>}
    </div>
  );
}

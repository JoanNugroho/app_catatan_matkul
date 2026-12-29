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
      className={`flex flex-col items-center rounded-2xl bg-lembar px-6 py-12 text-center text-ink shadow-kertas ${className}`}
    >
      {/* dua lembar kertas kosong */}
      <div className="relative h-16 w-20" aria-hidden>
        <span className="absolute top-1 left-3 h-14 w-10 -rotate-12 bg-line" />
        <span className="absolute top-1 left-7 h-14 w-10 rotate-6 bg-lampu shadow-kertas" />
      </div>
      <Judul className="mt-5 font-serif text-xl font-bold">{judul}</Judul>
      <p className="mt-1 max-w-sm text-sm text-ink-soft [overflow-wrap:anywhere]">{teks}</p>
      {aksi && <div className="mt-5">{aksi}</div>}
    </div>
  );
}

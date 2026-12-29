import { CheckCircle, Clock, XCircle } from "@phosphor-icons/react/dist/ssr";
import type { Catatan } from "@/lib/data";
import { palet, type Warna } from "@/lib/warna";

/* Cincin progres (gambar 2, "Reading now") */
export function Ring({
  value,
  warna,
  size = 52,
  label,
}: {
  value: number;
  warna: Warna;
  size?: number;
  label?: string;
}) {
  const p = palet(warna);
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `${value}%`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={p.soft}
          strokeWidth="4"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={p.base}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
        />
      </svg>
      <span className="absolute text-[11px] font-bold text-ink">{value}%</span>
    </div>
  );
}

export function StatusPill({ status }: { status: Catatan["status"] }) {
  const [Icon, gaya] =
    status === "Disetujui"
      ? [CheckCircle, "bg-[#e2f5e9] text-[#1f7a46]"]
      : status === "Menunggu"
        ? [Clock, "bg-[#fdf0dc] text-[#94600f]"]
        : [XCircle, "bg-danger-soft text-danger"];
  return (
    <span className={`inline-flex items-center gap-1 rounded-[3px] px-2.5 py-1 text-[11px] font-semibold ${gaya}`}>
      <Icon weight="fill" aria-hidden />
      {status}
    </span>
  );
}

export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="text-[26px] leading-tight font-bold tracking-tight text-ink">{title}</h2>
      {action}
    </div>
  );
}

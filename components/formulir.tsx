/** Bagian yang sama di form akun. */

export const gayaIsian =
  "mt-1.5 h-11 w-full rounded-xl border border-isian bg-lembar px-3.5 text-base outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-[#c43a28] disabled:bg-canvas disabled:text-ink-soft sm:text-sm";
export const gayaKartu = "rounded-2xl bg-lembar p-6 shadow-kertas sm:p-8";
export const gayaTombol =
  "inline-flex h-11 items-center justify-center rounded-[3px] bg-ink px-6 text-sm font-semibold text-white hover:bg-lampu hover:text-malam disabled:opacity-60";
export const gayaTombolBiasa =
  "inline-flex h-11 items-center justify-center rounded-[3px] border border-line bg-lembar px-5 text-sm font-semibold hover:border-ink disabled:opacity-60";

export function Isian({
  name,
  label,
  galat,
  ket,
  ...props
}: { name: string; label: string; galat?: string; ket?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        required
        aria-invalid={Boolean(galat)}
        aria-describedby={`${name}-ket`}
        className={gayaIsian}
        {...props}
      />
      <p id={`${name}-ket`} className={`mt-1.5 text-xs empty:hidden ${galat ? "text-[#c43a28]" : "text-ink-soft"}`}>
        {galat ?? ket}
      </p>
    </div>
  );
}

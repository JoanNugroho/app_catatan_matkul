/** Bagian yang sama di form akun. */

export const gayaIsian =
  "mt-1.5 h-11 w-full rounded-xl border border-isian bg-white px-3.5 text-base outline-none placeholder:text-muted focus:border-ink aria-[invalid=true]:border-[#e5483b] disabled:bg-canvas disabled:text-ink-soft sm:text-sm";
export const gayaKartu = "rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,.05)] sm:p-8";
export const gayaTombol =
  "inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-black disabled:opacity-60";
export const gayaTombolBiasa =
  "inline-flex h-11 items-center justify-center rounded-full border border-line bg-white px-5 text-sm font-semibold hover:border-ink disabled:opacity-60";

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

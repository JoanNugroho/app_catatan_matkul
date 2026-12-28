/** Kotak berdenyut penanda tempat selama data dimuat (fallback <Suspense> dan loading.tsx). */
export function Kerangka({ className, jumlah = 1 }: { className: string; jumlah?: number }) {
  return Array.from({ length: jumlah }, (_, i) => (
    <div key={i} aria-hidden className={`animate-pulse rounded-2xl ${className}`} />
  ));
}

/** Jalur tujuan setelah masuk (?lanjut=). Hanya jalur di situs ini, supaya tidak bisa dipakai mengalihkan ke situs lain. */
export function jalurAman(s: string | null | undefined): string | null {
  // peramban menganggap "\" sama dengan "/" dan membuang tab/baris baru dari alamat
  if (!s?.startsWith("/") || s.startsWith("//") || /[\\\p{Cc}]/u.test(s)) return null;
  // "/.//evil.com" diringkas peramban menjadi "//evil.com"
  return new URL(s, "http://situs.invalid").pathname.startsWith("//") ? null : s;
}

export function urlMasuk(lanjut?: string): string {
  const jalur = jalurAman(lanjut);
  return jalur ? `/masuk?lanjut=${encodeURIComponent(jalur)}` : "/masuk";
}

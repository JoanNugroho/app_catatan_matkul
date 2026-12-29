export type KataBesar = { angka?: string; kata: string };

/** Baris teks raksasa yang berjalan pelan, bergantian arah. Hanya hiasan: isinya diringkas di `ringkasan`. */
export function TeksBerjalan({ baris, ringkasan }: { baris: KataBesar[][]; ringkasan: string }) {
  return (
    <div className="teks-berjalan">
      <p className="sr-only">{ringkasan}</p>
      {baris.map((isi, i) => (
        <div key={i} aria-hidden className="teks-berjalan-baris" data-balik={i % 2 === 1 || undefined}>
          {/* dua salinan yang sama supaya putarannya tidak terlihat sambungannya */}
          {[0, 1].map((n) => (
            <span key={n}>
              {[...isi, ...isi].map((k, j) => (
                <span key={j}>
                  {k.angka && <small>{k.angka}</small>}
                  {k.kata}
                </span>
              ))}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

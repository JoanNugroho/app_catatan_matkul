import { Lightbulb } from "@phosphor-icons/react/dist/ssr";
import type { BlokIsi } from "@/lib/data";

function Blok({ b, aksen }: { b: BlokIsi; aksen: string }) {
  switch (b.t) {
    case "h":
      return <h2 className="mt-8 text-xl font-bold first:mt-0">{b.teks}</h2>;
    case "p":
      return <p className="mt-3 leading-[1.8] text-[#34363b]">{b.teks}</p>;
    case "list":
      return (
        <ul className="mt-3 space-y-2">
          {b.item.map((it) => (
            <li key={it} className="flex gap-3 leading-relaxed text-[#34363b]">
              <span
                className="mt-[9px] size-1.5 shrink-0 rounded-full"
                style={{ background: aksen }}
              />
              {it}
            </li>
          ))}
        </ul>
      );
    case "code":
      return (
        <pre className="mt-4 overflow-x-auto rounded-xl bg-ink p-4 font-mono text-[13px] leading-relaxed text-[#e8e8ea]">
          <code>{b.teks}</code>
        </pre>
      );
    case "tip":
      return (
        <div className="mt-5 flex gap-3 rounded-xl border border-[#f6dc9c] bg-[#fdf6e3] p-4 text-sm leading-relaxed text-[#6b5214]">
          <Lightbulb size={20} weight="fill" className="shrink-0 text-[#e9a21a]" aria-hidden />
          <p>{b.teks}</p>
        </div>
      );
  }
}

/** Isi catatan lama yang berupa blok teks; catatan baru berupa berkas (lihat PenampilBerkas). */
export function IsiCatatan({ isi, aksen }: { isi: BlokIsi[]; aksen: string }) {
  return isi.map((b, i) => <Blok key={i} b={b} aksen={aksen} />);
}

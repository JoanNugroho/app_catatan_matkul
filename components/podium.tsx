import Link from "next/link";
import { Crown } from "@phosphor-icons/react/dist/ssr";
import type { Warna } from "@/lib/warna";
import { Avatar } from "./avatar";
import { PanggungPodium } from "./panggung-podium";

export type Juara = {
  username: string;
  nama: string;
  warna: Warna;
  foto?: string | null;
  /** angka besar di balok, mis. poin atau jumlah bermanfaat */
  nilai: string;
  satuan: string;
  rincian: string;
};

/** Tiga besar di atas podium: juara 1 di tengah, 2 di kiri, 3 di kanan. Urutan di HTML tetap 1, 2, 3. */
export function Podium({ juara }: { juara: Juara[] }) {
  return (
    <PanggungPodium>
      {juara.slice(0, 3).map((k, i) => (
        <li key={k.username} className="podium-tempat" data-posisi={i + 1}>
          <Link href={`/profil/${k.username}`} className="podium-tautan">
            <span className="podium-orang">
              <span className="podium-ikon relative">
                <Avatar warna={k.warna} foto={k.foto} size={i ? "podium" : "juara"} />
                <span aria-hidden className="podium-mahkota">
                  <Crown weight="fill" />
                </span>
              </span>
              <span className="podium-nama">
                <span className="sr-only">Peringkat {i + 1}: </span>
                {k.nama}
              </span>
              <span className="podium-rincian">{k.rincian}</span>
            </span>
            <span className="podium-balok">
              <span aria-hidden className="podium-angka">
                {i + 1}
              </span>
              <span className="podium-nilai">
                <b>{k.nilai}</b> {k.satuan}
              </span>
              <span aria-hidden className="poster-kusut opacity-40!" />
            </span>
          </Link>
        </li>
      ))}
    </PanggungPodium>
  );
}

import Link from "next/link";
import { urlMasuk } from "@/lib/lanjut";
import { EmptyState } from "./empty-state";

/** Pengganti isi halaman yang butuh login. `lanjut` = halaman yang dituju lagi setelah masuk. */
export function MasukDulu({ teks, lanjut }: { teks: string; lanjut: string }) {
  return (
    <EmptyState
      judul="Masuk dulu"
      teks={teks}
      aksi={
        <Link href={urlMasuk(lanjut)} className="rounded-[3px] bg-ink px-5 py-2.5 text-sm font-semibold text-white">
          Masuk
        </Link>
      }
    />
  );
}

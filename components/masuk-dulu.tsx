import Link from "next/link";
import { EmptyState } from "./empty-state";

/** Pengganti isi halaman yang butuh login. */
export function MasukDulu({ teks }: { teks: string }) {
  return (
    <EmptyState
      judul="Masuk dulu"
      teks={teks}
      aksi={
        <Link href="/masuk" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white">
          Masuk
        </Link>
      }
    />
  );
}

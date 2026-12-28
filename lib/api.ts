import { GalatAturan, galatDb } from "./galat";
import { periksa, type Skema } from "./validasi";

/** Baca body JSON lalu validasi; kembalikan data atau Response 400. */
export async function bacaBody<S extends Skema>(req: Request, skema: S) {
  const r = periksa(skema, await req.json().catch(() => null));
  return r.ok ? r.data : Response.json({ pesan: "Data tidak valid.", galat: r.galat }, { status: 400 });
}

export async function bacaBodyParsial<S extends Skema>(req: Request, skema: S) {
  const r = periksa(skema, await req.json().catch(() => null), true);
  return r.ok ? r.data : Response.json({ pesan: "Data tidak valid.", galat: r.galat }, { status: 400 });
}

/** Ubah pelanggaran constraint Postgres jadi 409 yang bisa dibaca; selain itu lempar lagi. */
export function konflik(e: unknown, pesan: Record<string, string>) {
  const { kode } = galatDb(e);
  if (kode && pesan[kode]) return Response.json({ pesan: pesan[kode] }, { status: 409 });
  throw e;
}

export const UNIK = "23505";
export const FK = "23503";
/** Baris masih dirujuk (ON DELETE RESTRICT): Postgres terbaru (juga PGlite) memakai 23001, versi 16 memakai 23503. */
export const masihDipakai = (pesan: string) => ({ "23001": pesan, [FK]: pesan });

export const tidakAda = () => Response.json({ pesan: "Tidak ditemukan." }, { status: 404 });

/** Jalankan aksi lib dan ubah GalatAturan jadi respons; error lain dilempar lagi. */
export async function balas(aksi: () => Promise<Response>) {
  try {
    return await aksi();
  } catch (e) {
    if (!(e instanceof GalatAturan)) throw e;
    return Response.json({ pesan: e.message, galat: e.galat }, { status: e.status });
  }
}

/** Id serial dari URL, atau null kalau bukan bilangan yang muat di kolom integer. */
export function idAngka(s: string) {
  const n = Number(s);
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}

/** Baca body mentah sampai `maks` byte; null kalau lebih, tanpa menampung sisanya di memori. */
export async function bacaBiner(req: Request, maks: number) {
  if (Number(req.headers.get("content-length")) > maks) return null;
  const potongan: Uint8Array[] = [];
  let total = 0;
  const pembaca = req.body?.getReader();
  for (let r = await pembaca?.read(); r && !r.done; r = await pembaca?.read()) {
    total += r.value.length;
    if (total > maks) {
      await pembaca?.cancel();
      return null;
    }
    potongan.push(r.value);
  }
  return Buffer.concat(potongan);
}

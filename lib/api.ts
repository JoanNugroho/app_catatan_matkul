import { GalatAturan, galatDb } from "./galat";
import { PESAN_ISIAN, periksa, type Skema } from "./validasi";

/**
 * CSRF (NF-13): peramban yang menyebut asal permintaannya harus berasal dari situs ini; tanpa keterangan
 * itu pengirimnya bukan peramban. Bukan di proxy.ts, karena body lewat proxy dipotong di 10 MB (AB-03).
 */
export function tolakLintasSitus(req: Request): Response | null {
  const jenis = req.headers.get("sec-fetch-site");
  const asal = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const sah = jenis ? jenis === "same-origin" || jenis === "none" : !asal || URL.parse(asal)?.host === host;
  if (sah) return null;
  return Response.json(
    { pesan: "Permintaan ditolak karena dikirim dari situs lain. Buka situs ini langsung, lalu ulangi dari halamannya." },
    { status: 403 },
  );
}

/** Tolak lintas situs, baca body JSON, lalu validasi; kembalikan data atau Response 403/400. */
export async function bacaBody<S extends Skema>(req: Request, skema: S) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const r = periksa(skema, await req.json().catch(() => null));
  return r.ok ? r.data : Response.json({ pesan: PESAN_ISIAN, galat: r.galat }, { status: 400 });
}

export async function bacaBodyParsial<S extends Skema>(req: Request, skema: S) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const r = periksa(skema, await req.json().catch(() => null), true);
  return r.ok ? r.data : Response.json({ pesan: PESAN_ISIAN, galat: r.galat }, { status: 400 });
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

import type { Db } from "./db";
import * as schema from "./db/schema";
import { hashSandi } from "./sandi";
import { VERSI_SK } from "./validasi";

/** Sandinya tertulis di sini dan terlalu lemah, jadi akun ini tidak boleh ada di database yang bisa dibuka orang lain. */
const EMAIL = "camat@example.com";
const SANDI = "123";

/** Hanya `npm run dev` dengan database lokal di `.data`: bukan server produksi, bukan Vercel, bukan DATABASE_URL. */
export const pakaiAdminContoh = (env: { NODE_ENV?: string; DATABASE_URL?: string; VERCEL?: string }) =>
  env.NODE_ENV === "development" && !env.DATABASE_URL && !env.VERCEL;

/** Akun admin supaya anggota tim bisa langsung mencoba panel admin. Akun yang sudah ada tidak diubah. */
export async function buatAdminContoh(db: Db) {
  await db
    .insert(schema.pengguna)
    .values({
      username: "admin-camat",
      email: EMAIL,
      nama: "Admin Camat",
      sandiHash: await hashSandi(SANDI),
      peran: "admin",
      prodi: "Informatika",
      emailTerverifikasi: true,
      versiSk: VERSI_SK,
    })
    .onConflictDoNothing();
}

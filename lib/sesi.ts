import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "./db";
import { wajibVerifikasi } from "./email";
import { urlFoto } from "./format";
import type { Warna } from "./warna";

const { pengguna: p, sesi: s } = schema;
const HARI = 24 * 60 * 60 * 1000;
/** Sesi berakhir setelah 7 hari tidak aktif (SKPL-F-03). */
const UMUR_MS = 7 * HARI;

/** `emailTerverifikasi` juga true kalau server ini tidak mewajibkannya (lihat `wajibVerifikasi`). */
export type Sesi = {
  id: number;
  username: string;
  nama: string;
  peran: "mahasiswa" | "admin";
  emailTerverifikasi: boolean;
  warna: Warna;
  foto?: string;
};

export const tokenAcak = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Kembalikan token untuk cookie; di DB hanya disimpan hash-nya. */
export async function simpanSesi(penggunaId: number) {
  const token = tokenAcak();
  await (await db())
    .insert(s)
    .values({ tokenHash: hashToken(token), pengguna: penggunaId, kedaluwarsa: new Date(Date.now() + UMUR_MS) });
  return token;
}

export async function cariSesi(token: string): Promise<Sesi | null> {
  const conn = await db();
  const cocok = eq(s.tokenHash, hashToken(token));
  const [row] = await conn
    .select({ akun: { id: p.id, username: p.username, nama: p.nama, peran: p.peran, emailTerverifikasi: p.emailTerverifikasi, warna: p.warna }, fotoDiubah: p.fotoDiubah, kedaluwarsa: s.kedaluwarsa })
    .from(s)
    .innerJoin(p, eq(p.id, s.pengguna))
    .where(and(cocok, gt(s.kedaluwarsa, new Date()), eq(p.aktif, true)));
  if (!row) return null;
  // dipakai = aktif: perpanjang, tetapi cukup sekali sejam supaya tidak menulis di tiap permintaan
  const baru = Date.now() + UMUR_MS;
  if (baru - row.kedaluwarsa.getTime() > HARI / 24) await conn.update(s).set({ kedaluwarsa: new Date(baru) }).where(cocok);
  return {
    ...row.akun,
    emailTerverifikasi: row.akun.emailTerverifikasi || !wajibVerifikasi(),
    foto: urlFoto(row.akun.username, row.fotoDiubah),
  };
}

export async function buangSesi(token: string) {
  await (await db()).delete(s).where(eq(s.tokenHash, hashToken(token)));
}

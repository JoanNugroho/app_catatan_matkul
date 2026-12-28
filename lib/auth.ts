import { cookies } from "next/headers";
import { buangSesi, cariSesi, simpanSesi, type Sesi } from "./sesi";

export type { Sesi };

const COOKIE = "sesi";
// batas 7 hari tidak aktif dijaga database (lib/sesi.ts); cookie cukup berumur panjang
const UMUR_COOKIE = 365 * 24 * 60 * 60;

/** Token acak di cookie httpOnly; di DB hanya disimpan hash-nya. */
export async function buatSesi(penggunaId: number) {
  const token = await simpanSesi(penggunaId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax", // juga penahan CSRF untuk POST/PATCH/DELETE lintas situs
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UMUR_COOKIE,
  });
}

export async function tokenSesi() {
  return (await cookies()).get(COOKIE)?.value;
}

export async function penggunaSaatIni(): Promise<Sesi | null> {
  const token = await tokenSesi();
  return token ? cariSesi(token) : null;
}

export async function hapusSesi() {
  const token = await tokenSesi();
  if (token) await buangSesi(token);
  (await cookies()).delete(COOKIE);
}

/** Untuk route handler: kembalikan pengguna, atau Response 401/403 yang langsung di-return. */
export async function wajibLogin(): Promise<Sesi | Response> {
  return (await penggunaSaatIni()) ?? Response.json({ pesan: "Masuk dulu." }, { status: 401 });
}

export async function wajibAdmin(): Promise<Sesi | Response> {
  const u = await wajibLogin();
  if (u instanceof Response || u.peran === "admin") return u;
  return Response.json({ pesan: "Khusus admin." }, { status: 403 });
}

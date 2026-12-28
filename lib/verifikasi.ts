import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema, type Db } from "./db";
import { kirimEmail, tautan } from "./email";
import { GalatAturan, tidakDitemukan } from "./galat";
import { hashSandi } from "./sandi";
import { hashToken, tokenAcak } from "./sesi";

const { pengguna: p, sesi: s, tokenEmail: t } = schema;
const MENIT = 60_000;
const JAM = 60 * MENIT;
const JEDA_KIRIM = MENIT;

export function emailAdmin(email: string) {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .includes(email);
}

/** Token baru menggantikan yang lama. Null kalau yang lama dibuat kurang dari semenit lalu. */
async function buatToken(penggunaId: number, jenis: "verifikasi" | "reset", umurMs: number) {
  const token = tokenAcak();
  const kini = Date.now();
  const isi = { tokenHash: hashToken(token), kedaluwarsa: new Date(kini + umurMs), dibuat: new Date(kini) };
  const [row] = await (await db())
    .insert(t)
    .values({ pengguna: penggunaId, jenis, ...isi })
    .onConflictDoUpdate({ target: [t.pengguna, t.jenis], set: isi, setWhere: lt(t.dibuat, new Date(kini - JEDA_KIRIM)) })
    .returning({ pengguna: t.pengguna });
  return row ? token : null;
}

/** Kirim tautan verifikasi yang berlaku 24 jam (SKPL-F-02). */
export async function mintaVerifikasi(penggunaId: number) {
  const [u] = await (await db()).select().from(p).where(eq(p.id, penggunaId));
  if (!u) throw tidakDitemukan("Akun");
  if (u.emailTerverifikasi) throw new GalatAturan(409, "Emailmu sudah terverifikasi.");
  const token = await buatToken(u.id, "verifikasi", 24 * JAM);
  if (!token) throw new GalatAturan(429, "Tautan baru saja dikirim. Cek email atau folder spam, lalu coba lagi dalam 1 menit.");
  await kirimEmail({
    ke: u.email,
    judul: "Verifikasi email CatatanMatkul",
    teks: `Halo ${u.nama},\n\nBuka tautan ini untuk memverifikasi emailmu (berlaku 24 jam):\n${tautan(`/api/auth/verifikasi?token=${token}`)}\n\nAbaikan email ini kalau kamu tidak mendaftar di CatatanMatkul.`,
  });
}

/** Peran admin dari ADMIN_EMAILS hanya diberikan pada verifikasi pertama, jadi yang dicabut tidak kembali. */
async function tandaiTerverifikasi(tx: Db, penggunaId: number) {
  const [u] = await tx
    .update(p)
    .set({ emailTerverifikasi: true })
    .where(and(eq(p.id, penggunaId), eq(p.emailTerverifikasi, false)))
    .returning({ email: p.email });
  if (u && emailAdmin(u.email)) await tx.update(p).set({ peran: "admin" }).where(eq(p.id, penggunaId));
}

/** Token tetap berlaku sampai kedaluwarsa: pemindai email sering membuka tautan lebih dulu. */
export async function verifikasiEmail(token: string) {
  return (await db()).transaction(async (tx) => {
    const [row] = await tx
      .select({ pengguna: t.pengguna })
      .from(t)
      .where(and(eq(t.tokenHash, hashToken(token)), eq(t.jenis, "verifikasi"), gt(t.kedaluwarsa, new Date())));
    if (!row) return false;
    await tandaiTerverifikasi(tx, row.pengguna);
    return true;
  });
}

/**
 * Kirim tautan reset yang berlaku 1 jam (SKPL-F-04). Diam kalau email tidak
 * terdaftar, supaya orang lain tidak bisa menebak siapa yang punya akun.
 */
export async function mintaReset(email: string) {
  const [u] = await (await db()).select().from(p).where(eq(p.email, email));
  if (!u?.sandiHash || !u.aktif) return; // sandiHash kosong = akun contoh
  const token = await buatToken(u.id, "reset", JAM);
  if (!token) return;
  await kirimEmail({
    ke: u.email,
    judul: "Reset kata sandi CatatanMatkul",
    teks: `Halo ${u.nama},\n\nBuka tautan ini untuk membuat kata sandi baru (berlaku 1 jam, sekali pakai):\n${tautan(`/reset-sandi?token=${token}`)}\n\nAbaikan email ini kalau kamu tidak memintanya. Sandimu tidak berubah.`,
  });
}

/** Ganti sandi dengan token reset, lalu keluarkan semua perangkat. */
export async function resetSandi(token: string, sandi: string) {
  await (await db()).transaction(async (tx) => {
    // DELETE ... RETURNING: token yang sama tidak bisa dipakai dua kali walau bersamaan
    const [row] = await tx
      .delete(t)
      .where(and(eq(t.tokenHash, hashToken(token)), eq(t.jenis, "reset"), gt(t.kedaluwarsa, new Date())))
      .returning({ pengguna: t.pengguna });
    if (!row) throw new GalatAturan(400, "Tautan reset tidak berlaku atau sudah dipakai. Minta tautan baru.");
    await tx
      .update(p)
      .set({ sandiHash: await hashSandi(sandi), gagalMasuk: 0, terkunciSampai: null })
      .where(eq(p.id, row.pengguna));
    await tx.delete(s).where(eq(s.pengguna, row.pengguna));
    await tandaiTerverifikasi(tx, row.pengguna);
  });
}

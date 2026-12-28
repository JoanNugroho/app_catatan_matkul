import { and, eq, isNull, lte, or, sql } from "drizzle-orm";
import { db, schema } from "./db";
import { GalatAturan, galatDb } from "./galat";
import { cocokSandi, hashSandi } from "./sandi";
import { VERSI_SK, type DataDaftar } from "./validasi";

const p = schema.pengguna;
const RINGKAS = { id: p.id, username: p.username, nama: p.nama, peran: p.peran };

export function emailAdmin(email: string) {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .includes(email);
}

/** SKPL-F-01 dan F-21: skema sudah memastikan `setujuSk` dicentang. */
export async function daftarAkun(d: DataDaftar) {
  try {
    const [u] = await (await db())
      .insert(p)
      .values({
        username: d.username,
        nama: d.nama,
        email: d.email,
        prodi: d.prodi,
        angkatan: d.angkatan,
        sandiHash: await hashSandi(d.password),
        peran: emailAdmin(d.email) ? "admin" : "mahasiswa",
        versiSk: VERSI_SK,
      })
      .returning(RINGKAS);
    return u;
  } catch (e) {
    const { kode, batasan } = galatDb(e);
    if (kode !== "23505") throw e;
    if (batasan.includes("email")) {
      const pesan = "Email ini sudah terdaftar. Masuk, atau pakai email lain.";
      throw new GalatAturan(409, pesan, { email: pesan });
    }
    const pesan = `Username ${d.username} sudah dipakai. Pilih username lain.`;
    throw new GalatAturan(409, pesan, { username: pesan });
  }
}

const MAKS_GAGAL = 5;
const LAMA_KUNCI_MENIT = 15;

const terkunci = (sampai: Date) =>
  new GalatAturan(
    429,
    `Akun dikunci karena ${MAKS_GAGAL} kali salah sandi. Coba lagi dalam ${Math.max(1, Math.ceil((sampai.getTime() - Date.now()) / 60_000))} menit.`,
  );

/** SKPL-F-03: lima kali gagal berturut-turut mengunci akun 15 menit. */
export async function masukAkun(email: string, sandi: string) {
  const conn = await db();
  const [u] = await conn.select().from(p).where(eq(p.email, email));
  const salah = new GalatAturan(401, "Email atau sandi salah.");
  if (!u) throw salah;
  const kini = new Date();
  if (u.terkunciSampai && u.terkunciSampai > kini) throw terkunci(u.terkunciSampai);

  const cocok = await cocokSandi(sandi, u.sandiHash);
  // syarat "belum terkunci" ada di UPDATE supaya tebakan paralel tidak menembus kunci
  const batas = new Date(kini.getTime() + LAMA_KUNCI_MENIT * 60_000);
  const penuh = sql`${p.gagalMasuk} + 1 >= ${MAKS_GAGAL}`;
  const [baru] = await conn
    .update(p)
    .set(
      cocok
        ? { gagalMasuk: 0, terkunciSampai: null }
        : {
            gagalMasuk: sql`case when ${penuh} then 0 else ${p.gagalMasuk} + 1 end`,
            terkunciSampai: sql`case when ${penuh} then ${batas.toISOString()}::timestamptz end`,
          },
    )
    .where(and(eq(p.id, u.id), or(isNull(p.terkunciSampai), lte(p.terkunciSampai, kini))))
    .returning({ terkunciSampai: p.terkunciSampai });
  if (!baru) throw terkunci(batas);
  if (baru.terkunciSampai) throw terkunci(baru.terkunciSampai);
  if (!cocok) throw salah;
  return { id: u.id, username: u.username, nama: u.nama, peran: u.peran };
}

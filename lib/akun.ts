import { db, schema } from "./db";
import { GalatAturan, galatDb } from "./galat";
import { hashSandi } from "./sandi";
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

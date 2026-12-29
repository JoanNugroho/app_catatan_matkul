import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import { db, schema } from "./db";
import { GalatAturan, tidakDitemukan } from "./galat";
import type { DataAturPengguna } from "./validasi";

const { pengguna: p, sesi: s } = schema;
export const PER_HALAMAN = 20;

const KOLOM = {
  id: p.id,
  username: p.username,
  nama: p.nama,
  email: p.email,
  emailTerverifikasi: p.emailTerverifikasi,
  prodi: p.prodi,
  angkatan: p.angkatan,
  peran: p.peran,
  aktif: p.aktif,
  dibuat: p.dibuat,
};

/** Khusus admin, jadi boleh memuat email (SKPL-F-18). */
export async function cariPengguna(cari: string, halaman: number) {
  const conn = await db();
  const pola = `%${cari.trim().replace(/[\\%_]/g, "\\$&")}%`;
  const syarat = cari.trim() ? or(ilike(p.nama, pola), ilike(p.username, pola), ilike(p.email, pola)) : undefined;
  const [daftar, [{ total }]] = await Promise.all([
    conn
      .select(KOLOM)
      .from(p)
      .where(syarat)
      .orderBy(asc(p.nama), asc(p.id))
      .limit(PER_HALAMAN)
      .offset((halaman - 1) * PER_HALAMAN),
    conn.select({ total: count() }).from(p).where(syarat),
  ]);
  return { total, halaman, perHalaman: PER_HALAMAN, daftar };
}

/** Aktif/nonaktifkan akun, beri/cabut peran admin. */
export async function aturPengguna(adminId: number, username: string, d: Partial<DataAturPengguna>) {
  return (await db()).transaction(async (tx) => {
    // dua admin yang saling mencabut bersamaan antre di kunci ini, lalu yang kedua sudah bukan admin;
    // diurutkan id supaya tidak saling mengunci
    const admin = await tx
      .select({ id: p.id })
      .from(p)
      .where(and(eq(p.peran, "admin"), eq(p.aktif, true)))
      .orderBy(asc(p.id))
      .for("update");
    if (!admin.some((a) => a.id === adminId)) {
      throw new GalatAturan(403, "Akunmu sudah bukan admin aktif. Muat ulang halaman, atau minta admin lain memulihkannya.");
    }
    const [row] = await tx.update(p).set(d).where(eq(p.username, username)).returning(KOLOM);
    if (!row) throw tidakDitemukan("Pengguna");
    // selalu ada admin tersisa: yang mengubah tidak bisa mencabut dirinya
    if (row.id === adminId) throw new GalatAturan(409, "Kamu tidak bisa mengubah akunmu sendiri. Minta admin lain.");
    if (!row.aktif) await tx.delete(s).where(eq(s.pengguna, row.id));
    return row;
  });
}

import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "./db";
import { wajibVerifikasi } from "./email";
import { urlFoto } from "./format";
import { GalatAturan, tidakDitemukan } from "./galat";
import { cocokSandi, hashSandi } from "./sandi";
import { hashToken } from "./sesi";
import type { DataProfil } from "./validasi";

const { pengguna: p, sesi: s, fotoProfil: f, tokenEmail: t } = schema;

export const MAKS_FOTO = 2 * 1024 * 1024;

/** Data diri untuk pemiliknya sendiri, jadi boleh memuat email (NF-15). */
export async function profilSaya(id: number) {
  const [u] = await (await db())
    .select({
      username: p.username,
      nama: p.nama,
      email: p.email,
      emailTerverifikasi: p.emailTerverifikasi,
      prodi: p.prodi,
      angkatan: p.angkatan,
      fotoDiubah: p.fotoDiubah,
    })
    .from(p)
    .where(eq(p.id, id));
  if (!u) throw tidakDitemukan("Akun");
  const { fotoDiubah, ...profil } = u;
  return { ...profil, wajibVerifikasi: wajibVerifikasi(), foto: urlFoto(u.username, fotoDiubah) ?? null };
}

export async function ubahProfil(id: number, d: Partial<DataProfil>) {
  await (await db()).update(p).set(d).where(eq(p.id, id));
  return profilSaya(id);
}

/** Perangkat yang dipakai tetap masuk, yang lain dikeluarkan, dan tautan reset lama dimatikan. */
export async function gantiSandi(id: number, tokenIni: string, sandiLama: string, sandiBaru: string) {
  const conn = await db();
  const [u] = await conn.select({ sandiHash: p.sandiHash }).from(p).where(eq(p.id, id));
  if (!u || !(await cocokSandi(sandiLama, u.sandiHash))) {
    throw new GalatAturan(400, "Sandi lama salah.", { sandiLama: "Sandi lama salah." });
  }
  const sandiHash = await hashSandi(sandiBaru);
  await conn.transaction(async (tx) => {
    await tx.update(p).set({ sandiHash }).where(eq(p.id, id));
    await tx.delete(s).where(and(eq(s.pengguna, id), ne(s.tokenHash, hashToken(tokenIni))));
    // tautan reset yang diminta sebelumnya tidak boleh menimpa sandi baru ini
    await tx.delete(t).where(and(eq(t.pengguna, id), eq(t.jenis, "reset")));
  });
}

/* ---------- Foto ---------- */

/** Dilihat dari byte awal isinya, bukan ekstensi atau Content-Type kiriman (NF-14). */
export function tipeGambar(b: Uint8Array) {
  const awal = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (awal(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png" as const;
  if (awal(0xff, 0xd8, 0xff)) return "image/jpeg" as const;
  return null;
}

export const fotoKebesaran = () => new GalatAturan(413, "Ukuran foto melebihi batas 2 MB. Perkecil dulu fotonya.");

// disimpan di database karena layanan penyimpanan objek belum diputuskan (SKPL 10.2)
export async function simpanFoto(id: number, data: Buffer) {
  if (data.length > MAKS_FOTO) throw fotoKebesaran();
  const tipe = tipeGambar(data);
  if (!tipe) throw new GalatAturan(400, "Foto harus berupa JPG atau PNG.");
  await (await db()).transaction(async (tx) => {
    await tx.insert(f).values({ pengguna: id, tipe, data }).onConflictDoUpdate({ target: f.pengguna, set: { tipe, data } });
    await tx.update(p).set({ fotoDiubah: new Date() }).where(eq(p.id, id));
  });
  return profilSaya(id);
}

export async function hapusFoto(id: number) {
  await (await db()).transaction(async (tx) => {
    await tx.delete(f).where(eq(f.pengguna, id));
    await tx.update(p).set({ fotoDiubah: null }).where(eq(p.id, id));
  });
}

export async function ambilFoto(username: string) {
  const [row] = await (await db())
    .select({ tipe: f.tipe, data: f.data })
    .from(f)
    .innerJoin(p, eq(p.id, f.pengguna))
    .where(eq(p.username, username));
  return row;
}

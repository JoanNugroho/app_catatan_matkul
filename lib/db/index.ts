import { mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { count, eq, inArray } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { buatAdminContoh, pakaiAdminContoh } from "../admin-contoh";
import { sinkronkanBadge } from "../badge";
import { CATATAN, MATKUL, PENGGUNA } from "../data";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export { schema };

const MIGRASI = path.join(process.cwd(), "drizzle");

const KODE_MATKUL_LAMA = ["IF2110", "IF2240", "IF2250", "IF3130", "IF2230", "MA1101", "MA2181", "IF3151"] as const;
const PEMETAAN_SLUG_LAMA: Record<string, string> = {
  "pemrograman-web": "pemrograman-web-ti",
  "sistem-operasi": "sistem-operasi-ti",
  "kalkulus-1": "kalkulus-ti",
  statistika: "probabilitas-dan-statistik",
  imk: "interaksi-manusia-dan-komputer-si",
};

/** DATABASE_URL (Postgres/Supabase) kalau ada; kalau kosong pakai PGlite di ./.data/pglite (atau /tmp di Vercel). */
async function buka(): Promise<Db> {
  let db: Db;
  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    // prepare:false supaya jalan di pooler Supabase (mode transaction)
    const pg = drizzle({ connection: { url: process.env.DATABASE_URL, prepare: false }, schema });
    await migrate(pg, { migrationsFolder: MIGRASI });
    db = pg as unknown as Db;
  } else {
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const dataDir = process.env.VERCEL
      ? path.join(os.tmpdir(), "catatan-matkul", "pglite")
      : path.join(process.cwd(), ".data", "pglite");
    mkdirSync(dataDir, { recursive: true }); // PGlite tidak membuat folder induk
    const lite = drizzle({ connection: { dataDir }, schema });
    await migrate(lite, { migrationsFolder: MIGRASI });
    db = lite as unknown as Db;
  }
  await seed(db);
  await sinkronkanMatkul(db);
  await sinkronkanBadge(db);
  if (pakaiAdminContoh(process.env)) await buatAdminContoh(db);
  return db;
}

/** Isi data contoh dari lib/data.ts sekali saja, saat tabel semester masih kosong. */
async function seed(db: Db) {
  const [{ n }] = await db.select({ n: count() }).from(schema.semester);
  if (n > 0) return;
  await db.transaction(async (tx) => {
    await tx.insert(schema.semester).values(
      Array.from({ length: 8 }, (_, i) => ({ nomor: i + 1, nama: `Semester ${i + 1}` })),
    );
    await tx.insert(schema.mataKuliah).values(MATKUL);
    const akun = await tx
      .insert(schema.pengguna)
      .values(
        PENGGUNA.map((p) => ({
          username: p.username,
          email: `${p.username}@contoh.ac.id`,
          nama: p.nama,
          sandiHash: "", // akun contoh: tidak bisa login
          prodi: p.prodi,
          angkatan: p.angkatan,
          kampus: p.kampus,
          bio: p.bio,
          warna: p.warna,
          dibuat: new Date(p.bergabung),
        })),
      )
      .returning({ id: schema.pengguna.id, username: schema.pengguna.username });
    const idDari = new Map(akun.map((a) => [a.username, a.id]));
    await tx.insert(schema.catatan).values(
      CATATAN.map((c) => ({
        id: c.id,
        judul: c.judul,
        ringkasan: c.ringkasan,
        matkul: c.matkul,
        penulis: idDari.get(c.penulis)!,
        pertemuan: c.pertemuan,
        tag: c.tag,
        status: c.status,
        dibaca: c.dibaca,
        disukai: c.disukai,
        isi: c.isi,
        dibuat: new Date(c.tanggal),
      })),
    );
  });
}

/**
 * Sinkronkan daftar 200 mata kuliah FKI UMS ke database lama (yang sudah terisi sebelum impor CSV).
 * Tidak menimpa perubahan admin pada matkul yang sudah memakai kode FKI.
 */
export async function sinkronkanMatkul(db: Db) {
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.semester)
      .values(Array.from({ length: 8 }, (_, i) => ({ nomor: i + 1, nama: `Semester ${i + 1}` })))
      .onConflictDoNothing();

    await tx.insert(schema.mataKuliah).values(MATKUL).onConflictDoNothing();

    const lama = await tx
      .select({ slug: schema.mataKuliah.slug, kode: schema.mataKuliah.kode })
      .from(schema.mataKuliah)
      .where(inArray(schema.mataKuliah.kode, [...KODE_MATKUL_LAMA]));

    if (!lama.length) return;

    const baruDariSlug = new Map(MATKUL.map((m) => [m.slug, m]));
    for (const row of lama) {
      const target = PEMETAAN_SLUG_LAMA[row.slug];
      if (target && baruDariSlug.has(target)) {
        await tx.update(schema.catatan).set({ matkul: target }).where(eq(schema.catatan.matkul, row.slug));
        await tx.delete(schema.mataKuliah).where(eq(schema.mataKuliah.slug, row.slug));
        continue;
      }
      const baru = baruDariSlug.get(row.slug);
      if (baru) {
        await tx
          .update(schema.mataKuliah)
          .set({
            kode: baru.kode,
            nama: baru.nama,
            semester: baru.semester,
            sks: baru.sks,
            dosen: baru.dosen,
            prodi: baru.prodi,
            deskripsi: baru.deskripsi,
            warna: baru.warna,
            ikon: baru.ikon,
          })
          .where(eq(schema.mataKuliah.slug, row.slug));
      }
    }
  });
}

// satu koneksi per proses: PGlite tidak boleh dibuka dua kali di folder yang sama
const g = globalThis as { __db?: Promise<Db> };

export function db() {
  return (g.__db ??= buka().catch((e) => {
    g.__db = undefined;
    throw e;
  }));
}

import { registerHooks } from "node:module";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PGlite } from "@electric-sql/pglite";

/**
 * Alat bantu tes aturan yang butuh database: PGlite di memori dengan migrasi asli.
 * Pakai `await import("../x.ts")` SETELAH mengimpor file ini, karena hook di bawah
 * yang membuat Node paham impor tanpa ekstensi dan alias "@/".
 */
const AKAR = path.resolve(import.meta.dirname, "../..");

registerHooks({
  resolve(spec, ctx, lanjut) {
    const dasar = spec.startsWith("@/")
      ? path.join(AKAR, spec.slice(2))
      : spec.startsWith(".") && ctx.parentURL?.startsWith("file:")
        ? path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec)
        : null;
    const file =
      dasar &&
      [dasar, `${dasar}.ts`, path.join(dasar, "index.ts")].find((f) => existsSync(f) && statSync(f).isFile());
    return lanjut(file ? pathToFileURL(file).href : spec, ctx);
  },
});

const MIGRASI = path.join(AKAR, "drizzle");
const daftarMigrasi = () => readdirSync(MIGRASI).filter((f) => f.endsWith(".sql")).sort();

/** Jalankan migrasi dengan nomor `dari`..`sampai` (termasuk), untuk menguji pemetaan data lama. */
export async function migrasi(lite, dari = 0, sampai = Infinity) {
  for (const f of daftarMigrasi()) {
    const n = Number(f.slice(0, 4));
    if (n < dari || n > sampai) continue;
    await lite.transaction(async (tx) => {
      for (const s of readFileSync(path.join(MIGRASI, f), "utf8").split("--> statement-breakpoint")) await tx.exec(s);
    });
  }
}

export const dbKosong = () => PGlite.create();

/** Database siap pakai: db() di lib/db mengarah ke sini. Isinya 1 matkul, 1 admin, dan mhs1–mhs5. */
export async function siapkanDb() {
  const lite = await dbKosong();
  await migrasi(lite);
  const { drizzle } = await import("drizzle-orm/pglite");
  const { schema } = await import("../db/index.ts");
  const db = drizzle({ client: lite, schema });
  globalThis.__db = Promise.resolve(db);
  await db.insert(schema.semester).values({ nomor: 3, nama: "Semester 3" });
  await db.insert(schema.mataKuliah).values({
    slug: "basis-data", kode: "TI301", nama: "Basis Data", semester: 3, sks: 3, dosen: "",
    prodi: "Teknik Informatika", deskripsi: "Tabel dan relasi.", warna: "teal", ikon: "database",
  });
  const akun = await db
    .insert(schema.pengguna)
    .values(
      ["admin", "mhs1", "mhs2", "mhs3", "mhs4", "mhs5"].map((u) => ({
        username: u, email: `${u}@uji.id`, nama: `Nama ${u}`, sandiHash: "", emailTerverifikasi: true,
        peran: u === "admin" ? "admin" : "mahasiswa",
      })),
    )
    .returning();
  const id = Object.fromEntries(akun.map((a) => [a.username, a.id]));
  let n = 0;
  /** Tambah catatan milik mhs1 (bisa ditimpa), kembalikan id-nya. */
  const catat = async (isi = {}) => {
    const cid = `catatan-${++n}`;
    await db.insert(schema.catatan).values({
      id: cid, judul: `Catatan ${n}`, ringkasan: "ringkas", matkul: "basis-data", penulis: id.mhs1,
      pertemuan: 1, isi: [{ t: "p", teks: "isi" }], status: "Disetujui", ...isi,
    });
    return cid;
  };
  return { db, lite, schema, id, catat };
}

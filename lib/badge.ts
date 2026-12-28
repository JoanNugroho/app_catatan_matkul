import { and, count, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "./db";
import * as schema from "./db/schema";

const { badge: b, catatan: c, notifikasi: n, penggunaBadge: pb, rating: r } = schema;

export interface DefinisiBadge {
  kode: string;
  nama: string;
  deskripsi: string;
  syarat: string;
  metrik: "catatan" | "rating" | "unduhan";
  target: number;
}

/** Aturan pemberian badge otomatis berdasarkan pencapaian (SKPL-F-22, AB-13). */
export const DAFTAR_BADGE: readonly DefinisiBadge[] = [
  {
    kode: "catatan-pertama",
    nama: "Kontributor Pertama",
    deskripsi: "Berhasil membagikan catatan pertama yang disetujui.",
    syarat: "1 catatan disetujui",
    metrik: "catatan",
    target: 1,
  },
  {
    kode: "lima-catatan",
    nama: "Rajin Berbagi",
    deskripsi: "Konsisten berbagi dengan minimal 5 catatan yang disetujui.",
    syarat: "5 catatan disetujui",
    metrik: "catatan",
    target: 5,
  },
  {
    kode: "sepuluh-catatan",
    nama: "Kontributor Andal",
    deskripsi: "Telah membagikan 10 catatan kuliah yang disetujui.",
    syarat: "10 catatan disetujui",
    metrik: "catatan",
    target: 10,
  },
  {
    kode: "sepuluh-rating",
    nama: "Catatan Membantu",
    deskripsi: "Menerima 10 rating bermanfaat dari sesama mahasiswa.",
    syarat: "10 rating bermanfaat diterima",
    metrik: "rating",
    target: 10,
  },
  {
    kode: "lima-puluh-rating",
    nama: "Favorit Mahasiswa",
    deskripsi: "Menerima 50 rating bermanfaat pada catatan yang disetujui.",
    syarat: "50 rating bermanfaat diterima",
    metrik: "rating",
    target: 50,
  },
  {
    kode: "seratus-unduhan",
    nama: "Banyak Diunduh",
    deskripsi: "Catatan yang disetujui telah diunduh minimal 100 kali.",
    syarat: "100 unduhan diterima",
    metrik: "unduhan",
    target: 100,
  },
] as const;

export interface CapaianKontributor {
  catatanDisetujui: number;
  ratingDiterima: number;
  unduhanDiterima: number;
}

/** Fungsi murni: tentukan kode badge yang layak diterima dari capaian kontributor (SKPL-F-22, AB-13). */
export function tentukanBadgeLayak(capaian: CapaianKontributor): string[] {
  return DAFTAR_BADGE.filter((def) => {
    const nilai =
      def.metrik === "catatan"
        ? capaian.catatanDisetujui
        : def.metrik === "rating"
          ? capaian.ratingDiterima
          : capaian.unduhanDiterima;
    return nilai >= def.target;
  }).map((def) => def.kode);
}

/** Pastikan master data badge tersedia di database (idempoten). */
export async function sinkronkanBadge(conn: Db) {
  await conn
    .insert(b)
    .values(
      DAFTAR_BADGE.map(({ kode, nama, deskripsi, syarat }) => ({
        kode,
        nama,
        deskripsi,
        syarat,
      })),
    )
    .onConflictDoNothing();
}

/** Hitung capaian kontributor hanya dari catatan berstatus Disetujui (AB-13). */
export async function hitungCapaianPengguna(
  conn: Db,
  penggunaId: number,
): Promise<CapaianKontributor> {
  const [statCatatan] = await conn
    .select({
      catatanDisetujui: count(c.id),
      unduhanDiterima: sql<number>`coalesce(sum(${c.jumlahUnduhan}), 0)::int`,
    })
    .from(c)
    .where(and(eq(c.penulis, penggunaId), eq(c.status, "Disetujui")));

  const [statRating] = await conn
    .select({ ratingDiterima: count(r.pengguna) })
    .from(r)
    .innerJoin(c, eq(c.id, r.catatan))
    .where(and(eq(c.penulis, penggunaId), eq(c.status, "Disetujui")));

  return {
    catatanDisetujui: statCatatan?.catatanDisetujui ?? 0,
    unduhanDiterima: statCatatan?.unduhanDiterima ?? 0,
    ratingDiterima: statRating?.ratingDiterima ?? 0,
  };
}

/**
 * Evaluasi dan berikan badge otomatis ke kontributor berdasarkan catatan Disetujui (SKPL-F-22, AB-13).
 * Mengembalikan daftar kode badge yang baru diberikan.
 */
export async function evaluasiBadgePengguna(conn: Db, penggunaId: number) {
  await sinkronkanBadge(conn);
  const capaian = await hitungCapaianPengguna(conn, penggunaId);
  const kodeLayak = tentukanBadgeLayak(capaian);

  if (!kodeLayak.length) {
    return { capaian, badgeBaru: [] as string[] };
  }

  const semuaBadge = await conn
    .select({ id: b.id, kode: b.kode })
    .from(b)
    .where(inArray(b.kode, kodeLayak));

  if (!semuaBadge.length) {
    return { capaian, badgeBaru: [] as string[] };
  }

  const dimasukkan = await conn
    .insert(pb)
    .values(semuaBadge.map((item) => ({ pengguna: penggunaId, badge: item.id })))
    .onConflictDoNothing()
    .returning({ badgeId: pb.badge });

  const idBaru = new Set(dimasukkan.map((x) => x.badgeId));
  const badgeBaru = semuaBadge.filter((item) => idBaru.has(item.id)).map((item) => item.kode);
  if (badgeBaru.length) {
    // langsung ke tabel: lib/notifikasi mengimpor lib/db, sedangkan lib/db mengimpor file ini
    await conn.insert(n).values(
      DAFTAR_BADGE.filter((def) => badgeBaru.includes(def.kode)).map((def) => ({
        pengguna: penggunaId,
        jenis: "badge" as const,
        pesan: `Selamat, kamu mendapat badge "${def.nama}". ${def.deskripsi}`,
      })),
    );
  }
  return { capaian, badgeBaru };
}

/** Ambil daftar badge yang sudah dimiliki pengguna beserta waktu pemberiannya. */
export async function daftarBadgePengguna(conn: Db, penggunaId: number) {
  return conn
    .select({
      kode: b.kode,
      nama: b.nama,
      deskripsi: b.deskripsi,
      syarat: b.syarat,
      diberikanPada: pb.diberikanPada,
    })
    .from(pb)
    .innerJoin(b, eq(b.id, pb.badge))
    .where(eq(pb.pengguna, penggunaId));
}

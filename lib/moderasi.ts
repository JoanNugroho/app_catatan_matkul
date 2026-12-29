import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { evaluasiBadgePengguna } from "./badge";
import { kunciCatatanTerlihat } from "./catatan";
import { db, schema, type Db } from "./db";
import { GalatAturan, tidakDitemukan } from "./galat";
import { kirimNotifikasi, type NotifikasiBaru } from "./notifikasi";
import type { AKSI_MODERASI, STATUS_CATATAN } from "./validasi";

const { catatan: c, laporan: lap, logModerasi: l, pengguna: p } = schema;

export type AksiModerasi = (typeof AKSI_MODERASI)[number];
type Status = (typeof STATUS_CATATAN)[number];

/** Siklus status SKPL 8.1. */
const ATURAN: Record<
  AksiModerasi,
  { dari: Status[]; ke: Status; wajibAlasan: boolean; jenis: NotifikasiBaru["jenis"]; hasil: string }
> = {
  setujui: { dari: ["Menunggu"], ke: "Disetujui", wajibAlasan: false, jenis: "disetujui", hasil: "disetujui dan sudah tampil" },
  tolak: { dari: ["Menunggu"], ke: "Ditolak", wajibAlasan: true, jenis: "ditolak", hasil: "ditolak" },
  sembunyikan: { dari: ["Disetujui"], ke: "Disembunyikan", wajibAlasan: true, jenis: "disembunyikan", hasil: "disembunyikan" },
  pulihkan: { dari: ["Disembunyikan"], ke: "Disetujui", wajibAlasan: false, jenis: "dipulihkan", hasil: "ditampilkan lagi" },
  hapus: {
    dari: ["Menunggu", "Disetujui", "Ditolak", "Disembunyikan"],
    ke: "Dihapus",
    wajibAlasan: true,
    jenis: "dihapus",
    hasil: "dihapus admin",
  },
};

export function periksaAlasan(aksi: AksiModerasi, alasan: string) {
  if (!ATURAN[aksi].wajibAlasan || alasan.trim()) return;
  const pesan = "Isi alasannya dulu. Alasan ini dikirim ke kontributor.";
  throw new GalatAturan(400, pesan, { alasan: pesan });
}

/**
 * AB-02: menyetujui dan menolak hanya berlaku untuk versi yang dilihat admin. Penulis bisa mengganti
 * berkasnya selama catatan masih Menunggu, dan statusnya tidak berubah, jadi status saja tidak cukup.
 */
function bacaVersi(aksi: AksiModerasi, versi: string) {
  if (aksi !== "setujui" && aksi !== "tolak") return;
  const waktu = new Date(versi);
  if (!versi || Number.isNaN(waktu.getTime())) {
    throw new GalatAturan(400, "Versi catatan yang ditinjau tidak terbaca. Muat ulang halamannya, lalu putuskan lagi.");
  }
  return waktu;
}

/** Catat keputusan dan beri tahu kontributor. `adminId` null berarti keputusan otomatis sistem. */
export async function catatKeputusan(
  tx: Db,
  adminId: number | null,
  catatan: { id: string; judul: string; penulis: number },
  aksi: AksiModerasi,
  alasan: string,
) {
  await tx.insert(l).values({ catatan: catatan.id, admin: adminId, aksi, alasan });
  await kirimNotifikasi(tx, [
    {
      pengguna: catatan.penulis,
      jenis: ATURAN[aksi].jenis,
      pesan: `Catatan "${catatan.judul}" ${ATURAN[aksi].hasil}.${alasan ? ` Alasan: ${alasan}` : ""}`,
      catatan: catatan.id,
    },
  ]);
}

/** Tutup semua laporan yang masih terbuka dan beri tahu pelapornya (SKPL-F-17). */
export async function tutupLaporan(
  tx: Db,
  catatan: { id: string; judul: string },
  status: "Ditindaklanjuti" | "Ditolak",
  hasil = status === "Ditolak" ? "Admin tidak menemukan pelanggaran." : "Admin sudah menindaklanjutinya.",
) {
  const rows = await tx
    .update(lap)
    .set({ status })
    .where(and(eq(lap.catatan, catatan.id), eq(lap.status, "Terbuka")))
    .returning({ pelapor: lap.pelapor });
  await kirimNotifikasi(
    tx,
    rows.map((r) => ({
      pengguna: r.pelapor,
      jenis: "laporan_selesai" as const,
      pesan: `Laporanmu untuk catatan "${catatan.judul}" selesai ditinjau. ${hasil}`,
      catatan: catatan.id,
    })),
  );
  return rows.length;
}

/** Ubah status di dalam transaksi pemanggil. Syarat status asal dan versi ada di UPDATE, jadi keputusan ganda atau basi mendapat 409. */
export async function ubahStatus(
  tx: Db,
  adminId: number | null,
  catatanId: string,
  aksi: AksiModerasi,
  alasan: string,
  versi?: Date,
) {
  const a = ATURAN[aksi];
  const [row] = await tx
    .update(c)
    .set({ status: a.ke, diperbarui: new Date() })
    .where(
      and(
        eq(c.id, catatanId),
        inArray(c.status, a.dari),
        // Postgres menyimpan mikrodetik, sedangkan versi dari JSON hanya sampai milidetik
        versi && sql`date_trunc('milliseconds', ${c.diperbarui}) = ${versi.toISOString()}::timestamptz`,
      ),
    )
    .returning({ id: c.id, judul: c.judul, penulis: c.penulis, status: c.status });
  if (!row) {
    const [ada] = await tx.select({ status: c.status }).from(c).where(eq(c.id, catatanId));
    if (!ada) throw tidakDitemukan("Catatan");
    if (a.dari.includes(ada.status)) {
      throw new GalatAturan(409, "Penulis baru saja mengubah catatan ini. Periksa versi terbarunya dulu, lalu putuskan lagi.");
    }
    throw new GalatAturan(409, `Aksi ini tidak berlaku karena catatan sudah berstatus ${ada.status}. Muat ulang daftarnya.`);
  }
  await catatKeputusan(tx, adminId, row, aksi, alasan);
  // keputusan admin sekaligus menjawab laporan; penyembunyian otomatis (AB-09) masih menunggu tinjauan
  if (adminId !== null) {
    if (aksi === "sembunyikan" || aksi === "hapus") await tutupLaporan(tx, row, "Ditindaklanjuti");
    if (aksi === "pulihkan") await tutupLaporan(tx, row, "Ditolak");
  }
  return { id: row.id, status: row.status };
}

/** SKPL-F-16 dan AB-10. */
export async function moderasi(adminId: number, catatanId: string, aksi: AksiModerasi, alasan: string, versi = "") {
  periksaAlasan(aksi, alasan);
  const dilihat = bacaVersi(aksi, versi);
  const conn = await db();
  const hasil = await conn.transaction((tx) => ubahStatus(tx, adminId, catatanId, aksi, alasan, dilihat));
  // catatan yang baru disetujui bisa membuat penulisnya mendapat badge (AB-13)
  if (hasil.status === "Disetujui") {
    const [{ penulis }] = await conn.select({ penulis: c.penulis }).from(c).where(eq(c.id, catatanId));
    await evaluasiBadgePengguna(conn, penulis);
  }
  return hasil;
}

/** Penulis menghapus catatannya sendiri: disembunyikan dari semua orang, barisnya tetap ada (SKPL 7.3). */
export async function hapusSendiri(penggunaId: number, catatanId: string) {
  await (await db()).transaction(async (tx) => {
    const row = await kunciCatatanTerlihat(tx, catatanId, penggunaId);
    if (row.status === "Dihapus") throw tidakDitemukan("Catatan");
    if (row.penulis !== penggunaId) throw new GalatAturan(403, "Kamu hanya bisa menghapus catatanmu sendiri.");
    await tx.update(c).set({ status: "Dihapus", diperbarui: new Date() }).where(eq(c.id, catatanId));
    await tutupLaporan(tx, row, "Ditindaklanjuti", "Catatannya sudah dihapus oleh penulisnya.");
  });
}

export async function riwayatModerasi(catatanId: string) {
  return (await db())
    .select({ id: l.id, aksi: l.aksi, alasan: l.alasan, dibuat: l.dibuat, admin: { username: p.username, nama: p.nama } })
    .from(l)
    .leftJoin(p, eq(p.id, l.admin))
    .where(eq(l.catatan, catatanId))
    .orderBy(asc(l.id));
}

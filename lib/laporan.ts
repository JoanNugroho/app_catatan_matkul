import { and, asc, count, eq } from "drizzle-orm";
import { db, schema } from "./db";
import { GalatAturan, galatDb, tidakDitemukan } from "./galat";
import { kirimNotifikasi } from "./notifikasi";
import { catatKeputusan, periksaAlasan, tutupLaporan, ubahStatus } from "./moderasi";
import type { AKSI_LAPORAN, DataLaporan, STATUS_LAPORAN } from "./validasi";

const { laporan: l, catatan: c, pengguna: p } = schema;

/** AB-09: mulai jumlah ini catatan otomatis disembunyikan sampai ditinjau. */
const BATAS_SEMBUNYI = 3;

const terbuka = (catatanId: string) => and(eq(l.catatan, catatanId), eq(l.status, "Terbuka"));

/** SKPL-F-15 dan AB-09. */
export async function buatLaporan(pelaporId: number, d: DataLaporan) {
  if (d.kategori === "lainnya" && !d.keterangan) {
    const pesan = "Jelaskan masalahnya di keterangan kalau memilih alasan lainnya.";
    throw new GalatAturan(400, pesan, { keterangan: pesan });
  }
  try {
    return await (await db()).transaction(async (tx) => {
      // baris catatan dikunci supaya laporan yang datang bersamaan dihitung bergiliran
      const [ada] = await tx
        .select({ penulis: c.penulis })
        .from(c)
        .where(and(eq(c.id, d.catatan), eq(c.status, "Disetujui")))
        .for("update");
      if (!ada) throw new GalatAturan(404, "Catatan ini tidak ada atau sedang tidak ditampilkan, jadi tidak bisa dilaporkan.");
      if (ada.penulis === pelaporId) {
        throw new GalatAturan(403, "Kamu tidak bisa melaporkan catatanmu sendiri. Kalau ada yang salah, ubah atau hapus lewat Catatan Saya.");
      }
      const [row] = await tx.insert(l).values({ ...d, pelapor: pelaporId }).returning({ id: l.id, status: l.status });
      const [{ n }] = await tx.select({ n: count() }).from(l).where(terbuka(d.catatan));
      if (n >= BATAS_SEMBUNYI) await ubahStatus(tx, null, d.catatan, "sembunyikan", `Ada ${n} laporan yang menunggu ditinjau admin.`);
      return row;
    });
  } catch (e) {
    if (galatDb(e).kode !== "23505") throw e;
    const [lama] = await (await db())
      .select({ status: l.status })
      .from(l)
      .where(and(eq(l.catatan, d.catatan), eq(l.pelapor, pelaporId)));
    throw new GalatAturan(
      409,
      lama?.status === "Terbuka"
        ? "Kamu sudah melaporkan catatan ini. Laporanmu sedang ditinjau admin."
        : "Kamu sudah pernah melaporkan catatan ini, dan laporanmu sudah ditinjau admin.",
    );
  }
}

/** Untuk admin: laporan dikelompokkan per catatan, yang paling banyak laporan terbukanya di atas (SKPL-F-17). */
export async function daftarLaporan(status?: (typeof STATUS_LAPORAN)[number]) {
  const rows = await (await db())
    .select({
      id: l.id,
      kategori: l.kategori,
      keterangan: l.keterangan,
      status: l.status,
      dibuat: l.dibuat,
      pelapor: { username: p.username, nama: p.nama },
      catatan: { id: c.id, judul: c.judul, status: c.status },
    })
    .from(l)
    .innerJoin(c, eq(c.id, l.catatan))
    .innerJoin(p, eq(p.id, l.pelapor))
    .where(status && eq(l.status, status))
    .orderBy(asc(l.id));
  const grup = new Map<string, { catatan: (typeof rows)[number]["catatan"]; terbuka: number; laporan: Omit<(typeof rows)[number], "catatan">[] }>();
  for (const { catatan, ...lap } of rows) {
    const g = grup.get(catatan.id) ?? { catatan, terbuka: 0, laporan: [] };
    g.laporan.push(lap);
    if (lap.status === "Terbuka") g.terbuka++;
    grup.set(catatan.id, g);
  }
  return [...grup.values()].sort((a, b) => b.terbuka - a.terbuka);
}

/** Satu keputusan untuk semua laporan terbuka pada sebuah catatan (SKPL-F-17). */
export async function tanganiLaporan(
  adminId: number,
  catatanId: string,
  aksi: (typeof AKSI_LAPORAN)[number],
  alasan: string,
) {
  if (aksi !== "tolak") periksaAlasan(aksi, alasan);
  return (await db()).transaction(async (tx) => {
    const [cat] = await tx
      .select({ id: c.id, judul: c.judul, penulis: c.penulis, status: c.status })
      .from(c)
      .where(eq(c.id, catatanId))
      .for("update");
    if (!cat) throw tidakDitemukan("Catatan");
    const [{ n }] = await tx.select({ n: count() }).from(l).where(terbuka(catatanId));
    if (!n) throw new GalatAturan(409, "Laporan untuk catatan ini sudah ditangani. Muat ulang daftarnya.");

    if (aksi === "tolak") {
      if (cat.status === "Disembunyikan") return ubahStatus(tx, adminId, catatanId, "pulihkan", alasan);
      await tutupLaporan(tx, cat, "Ditolak");
      // tanpa menyebut pelapornya
      const akibat =
        cat.status === "Disetujui" ? "jadi catatannya tetap tampil" : `dan catatannya masih berstatus ${cat.status}`;
      await kirimNotifikasi(tx, [
        {
          pengguna: cat.penulis,
          jenis: "laporan_selesai",
          pesan: `Laporan atas catatanmu "${cat.judul}" sudah ditinjau admin. Tidak ditemukan pelanggaran, ${akibat}.`,
          catatan: cat.id,
        },
      ]);
    } else if (aksi === "sembunyikan" && cat.status === "Disembunyikan") {
      // sudah tersembunyi otomatis: admin menetapkannya dengan alasan
      await catatKeputusan(tx, adminId, cat, "sembunyikan", alasan);
      await tutupLaporan(tx, cat, "Ditindaklanjuti");
    } else {
      return ubahStatus(tx, adminId, catatanId, aksi, alasan);
    }
    return { id: cat.id, status: cat.status };
  });
}

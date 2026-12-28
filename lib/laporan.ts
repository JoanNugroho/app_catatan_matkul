import { and, eq } from "drizzle-orm";
import { db, schema } from "./db";
import { GalatAturan, galatDb } from "./galat";
import type { DataLaporan } from "./validasi";

const { laporan: l, catatan: c } = schema;

/** SKPL-F-15. */
export async function buatLaporan(pelaporId: number, d: DataLaporan) {
  if (d.kategori === "lainnya" && !d.keterangan) {
    const pesan = "Jelaskan masalahnya di keterangan kalau memilih alasan lainnya.";
    throw new GalatAturan(400, pesan, { keterangan: pesan });
  }
  try {
    return await (await db()).transaction(async (tx) => {
      const [ada] = await tx
        .select({ id: c.id })
        .from(c)
        .where(and(eq(c.id, d.catatan), eq(c.status, "Disetujui")))
        .for("update");
      if (!ada) throw new GalatAturan(404, "Catatan ini tidak ada atau sedang tidak ditampilkan, jadi tidak bisa dilaporkan.");
      const [row] = await tx.insert(l).values({ ...d, pelapor: pelaporId }).returning({ id: l.id, status: l.status });
      return row;
    });
  } catch (e) {
    if (galatDb(e).kode === "23505") throw new GalatAturan(409, "Kamu sudah melaporkan catatan ini. Laporanmu sedang ditinjau admin.");
    throw e;
  }
}

import { eq, sql } from "drizzle-orm";
import { after } from "next/server";
import { tidakAda } from "@/lib/api";
import { wajibLogin } from "@/lib/auth";
import { evaluasiBadgePengguna } from "@/lib/badge";
import { bacaBerkas, bersihkanNamaBerkas, MIME_DARI_TIPE } from "@/lib/berkas";
import { bolehLihat } from "@/lib/catatan";
import { db, schema } from "@/lib/db";
import { emailkanNotifikasi } from "@/lib/notifikasi";

const { catatan: c, riwayatUnduhan: ru } = schema;

/**
 * Unduh berkas catatan asli dan catat jumlah unduhan + riwayat 30 hari (SKPL-F-13, AB-06, F-24).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]/unduh">) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  const { id } = await ctx.params;
  const conn = await db();
  const [row] = await conn
    .select({
      id: c.id,
      judul: c.judul,
      status: c.status,
      penulis: c.penulis,
      pathBerkas: c.pathBerkas,
      tipeBerkas: c.tipeBerkas,
      namaBerkasAsli: c.namaBerkasAsli,
    })
    .from(c)
    .where(eq(c.id, id));

  if (!row || !bolehLihat(row, u)) return tidakAda();
  if (!row.pathBerkas || !row.tipeBerkas) {
    return Response.json(
      { pesan: "Catatan ini tidak memiliki berkas untuk diunduh." },
      { status: 404 },
    );
  }

  const buf = await bacaBerkas(row.pathBerkas);
  if (!buf) {
    return Response.json(
      { pesan: "Berkas catatan tidak ditemukan di penyimpanan." },
      { status: 404 },
    );
  }

  await conn.transaction(async (tx) => {
    await tx
      .update(c)
      .set({ jumlahUnduhan: sql`${c.jumlahUnduhan} + 1` })
      .where(eq(c.id, id));
    await tx.insert(ru).values({
      catatan: id,
      pengguna: u.id,
    });
  });

  await evaluasiBadgePengguna(conn, row.penulis).catch(() => {});
  after(emailkanNotifikasi);

  const nama = bersihkanNamaBerkas(row.namaBerkasAsli || row.judul, row.tipeBerkas);
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": MIME_DARI_TIPE[row.tipeBerkas],
      "Content-Length": String(buf.byteLength),
      "Content-Disposition": `attachment; filename="${nama}"; filename*=UTF-8''${encodeURIComponent(nama)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}

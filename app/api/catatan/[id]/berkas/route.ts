import { eq } from "drizzle-orm";
import { tidakAda } from "@/lib/api";
import { penggunaSaatIni } from "@/lib/auth";
import {
  bacaBerkas,
  bersihkanNamaBerkas,
  MIME_DARI_TIPE,
  pratinjauTamuDiizinkan,
} from "@/lib/berkas";
import { db, schema } from "@/lib/db";

const c = schema.catatan;

/**
 * Akses berkas catatan untuk pratinjau inline di peramban (SKPL-F-12, AB-06).
 * - Catatan belum disetujui: hanya admin atau penulisnya (lainnya 404).
 * - Catatan disetujui: wajib login sesuai AB-06, kecuali env IZINKAN_PRATINJAU_TAMU=true (SKPL 10.2).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]/berkas">) {
  const { id } = await ctx.params;
  const [row] = await (await db())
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

  if (!row) return tidakAda();

  const u = await penggunaSaatIni();
  if (row.status !== "Terverifikasi") {
    if (u?.peran !== "admin" && u?.id !== row.penulis) return tidakAda();
  } else if (!u && !pratinjauTamuDiizinkan()) {
    return Response.json(
      { pesan: "Masuk dulu untuk mempratinjau berkas catatan." },
      { status: 401 },
    );
  }

  if (!row.pathBerkas || !row.tipeBerkas) {
    return Response.json({ pesan: "Catatan ini tidak memiliki berkas." }, { status: 404 });
  }

  const buf = await bacaBerkas(row.pathBerkas);
  if (!buf) {
    return Response.json(
      { pesan: "Berkas catatan tidak ditemukan di penyimpanan." },
      { status: 404 },
    );
  }

  const nama = bersihkanNamaBerkas(row.namaBerkasAsli || row.judul, row.tipeBerkas);
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": MIME_DARI_TIPE[row.tipeBerkas],
      "Content-Length": String(buf.byteLength),
      "Content-Disposition": `inline; filename="${nama}"; filename*=UTF-8''${encodeURIComponent(nama)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}

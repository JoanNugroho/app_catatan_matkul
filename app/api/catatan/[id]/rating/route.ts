import { and, count, eq } from "drizzle-orm";
import { after } from "next/server";
import { balas, tidakAda, tolakLintasSitus } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { bolehLihat } from "@/lib/catatan";
import { db, schema } from "@/lib/db";
import { emailkanNotifikasi } from "@/lib/notifikasi";
import { batalRating, beriRating } from "@/lib/rating";

const { catatan: c, rating: r } = schema;

/** Status rating "Bermanfaat" untuk sebuah catatan (SKPL-F-14). */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]/rating">) {
  const { id } = await ctx.params;
  const conn = await db();
  const [row] = await conn
    .select({ id: c.id, penulis: c.penulis, status: c.status })
    .from(c)
    .where(eq(c.id, id));
  const u = await penggunaSaatIni();
  if (!row || !bolehLihat(row, u)) return tidakAda();

  const [{ total }] = await conn.select({ total: count() }).from(r).where(eq(r.catatan, id));
  let sudahRating = false;
  if (u) {
    const [ada] = await conn
      .select({ pengguna: r.pengguna })
      .from(r)
      .where(and(eq(r.catatan, id), eq(r.pengguna, u.id)));
    sudahRating = Boolean(ada);
  }

  return Response.json({
    catatanId: id,
    jumlahRating: total,
    sudahRating,
    bisaRating: Boolean(u) && row.status === "Disetujui" && row.penulis !== u?.id,
  });
}

/**
 * Beri rating "Bermanfaat" (SKPL-F-14, AB-06, AB-07).
 * Maksimal 1 rating per pengguna per catatan, dan tidak boleh menilai catatan sendiri.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/catatan/[id]/rating">) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  return balas(async () => {
    const { id } = await ctx.params;
    const jumlahRating = await beriRating(u.id, id);
    after(emailkanNotifikasi);
    return Response.json({ catatanId: id, sudahRating: true, jumlahRating }, { status: 201 });
  });
}

/** Batalkan rating "Bermanfaat" milik pengguna yang sedang login (SKPL-F-14). */
export async function DELETE(req: Request, ctx: RouteContext<"/api/catatan/[id]/rating">) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  return balas(async () => {
    const { id } = await ctx.params;
    return Response.json({ catatanId: id, sudahRating: false, jumlahRating: await batalRating(u.id, id) });
  });
}

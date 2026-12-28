import { and, count, eq } from "drizzle-orm";
import { after } from "next/server";
import { konflik, tidakAda, UNIK } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { evaluasiBadgePengguna } from "@/lib/badge";
import { bolehLihat } from "@/lib/catatan";
import { db, schema } from "@/lib/db";
import { emailkanNotifikasi } from "@/lib/notifikasi";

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
export async function POST(_req: Request, ctx: RouteContext<"/api/catatan/[id]/rating">) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  const { id } = await ctx.params;
  const conn = await db();
  const [row] = await conn
    .select({ id: c.id, penulis: c.penulis, status: c.status })
    .from(c)
    .where(eq(c.id, id));

  if (!row) return tidakAda();
  if (row.status !== "Disetujui") {
    return Response.json(
      { pesan: "Hanya catatan yang sudah disetujui yang dapat diberi rating." },
      { status: 400 },
    );
  }
  if (row.penulis === u.id) {
    return Response.json(
      { pesan: "Kamu tidak dapat memberi rating pada catatanmu sendiri." },
      { status: 403 },
    );
  }

  try {
    const jumlahRating = await conn.transaction(async (tx) => {
      await tx.insert(r).values({ pengguna: u.id, catatan: id });
      const [{ total }] = await tx.select({ total: count() }).from(r).where(eq(r.catatan, id));
      await tx.update(c).set({ disukai: total }).where(eq(c.id, id));
      return total;
    });

    await evaluasiBadgePengguna(conn, row.penulis).catch(() => {});
    after(emailkanNotifikasi);

    return Response.json(
      { catatanId: id, sudahRating: true, jumlahRating },
      { status: 201 },
    );
  } catch (e) {
    return konflik(e, {
      [UNIK]: "Kamu sudah memberi rating bermanfaat pada catatan ini.",
    });
  }
}

/** Batalkan rating "Bermanfaat" milik pengguna yang sedang login (SKPL-F-14). */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/catatan/[id]/rating">) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  const { id } = await ctx.params;
  const conn = await db();
  const [row] = await conn.select({ id: c.id }).from(c).where(eq(c.id, id));
  if (!row) return tidakAda();

  const jumlahRating = await conn.transaction(async (tx) => {
    await tx.delete(r).where(and(eq(r.catatan, id), eq(r.pengguna, u.id)));
    const [{ total }] = await tx.select({ total: count() }).from(r).where(eq(r.catatan, id));
    await tx.update(c).set({ disukai: total }).where(eq(c.id, id));
    return total;
  });

  return Response.json({ catatanId: id, sudahRating: false, jumlahRating });
}

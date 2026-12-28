import { eq } from "drizzle-orm";
import { after } from "next/server";
import { balas, tidakAda } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { hapusSendiri } from "@/lib/moderasi";
import { emailkanNotifikasi } from "@/lib/notifikasi";

const c = schema.catatan;

/** Isi lengkap. Yang belum disetujui hanya untuk admin dan penulisnya; yang dihapus hanya untuk admin. */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const [row] = await (await db()).select().from(c).where(eq(c.id, (await ctx.params).id));
  if (!row) return tidakAda();
  if (row.status !== "Disetujui") {
    const u = await penggunaSaatIni();
    if (u?.peran !== "admin" && (row.status === "Dihapus" || u?.id !== row.penulis)) return tidakAda();
  }
  return Response.json(row);
}

/** Penulis menghapus catatannya sendiri. Admin memakai /api/catatan/[id]/moderasi karena wajib beralasan. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  after(emailkanNotifikasi);
  return balas(async () => {
    await hapusSendiri(u.id, (await ctx.params).id);
    return new Response(null, { status: 204 });
  });
}

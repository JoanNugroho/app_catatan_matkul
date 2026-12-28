import { eq } from "drizzle-orm";
import { bacaBodyParsial, FK, konflik, masihDipakai, tidakAda, UNIK } from "@/lib/api";
import { wajibAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { SKEMA_UBAH_MATKUL } from "@/lib/validasi";

const m = schema.mataKuliah;

export async function GET(_req: Request, ctx: RouteContext<"/api/matkul/[slug]">) {
  const { slug } = await ctx.params;
  const [row] = await (await db()).select().from(m).where(eq(m.slug, slug));
  return row ? Response.json(row) : tidakAda();
}

// slug tidak bisa diubah: dipakai di URL dan dirujuk catatan
export async function PATCH(req: Request, ctx: RouteContext<"/api/matkul/[slug]">) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const { slug } = await ctx.params;
  const d = await bacaBodyParsial(req, SKEMA_UBAH_MATKUL);
  if (d instanceof Response) return d;
  try {
    const [row] = await (await db()).update(m).set(d).where(eq(m.slug, slug)).returning();
    return row ? Response.json(row) : tidakAda();
  } catch (e) {
    return konflik(e, { [UNIK]: "Kode mata kuliah sudah dipakai.", [FK]: `Semester ${d.semester} belum ada.` });
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/matkul/[slug]">) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const { slug } = await ctx.params;
  try {
    const [row] = await (await db()).delete(m).where(eq(m.slug, slug)).returning();
    return row ? new Response(null, { status: 204 }) : tidakAda();
  } catch (e) {
    return konflik(e, masihDipakai("Mata kuliah ini punya catatan, jadi tidak bisa dihapus. Nonaktifkan saja."));
  }
}

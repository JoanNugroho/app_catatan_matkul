import { and, eq, sql } from "drizzle-orm";
import { bacaBodyParsial, FK, konflik, masihDipakai, tidakAda, tolakLintasSitus, UNIK } from "@/lib/api";
import { wajibAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { SKEMA_UBAH_MATKUL } from "@/lib/validasi";

const { mataKuliah: m, catatan: c } = schema;

export async function GET(_req: Request, ctx: RouteContext<"/api/matkul/[slug]">) {
  const { slug } = await ctx.params;
  const [row] = await (await db())
    .select({
      slug: m.slug,
      kode: m.kode,
      nama: m.nama,
      semester: m.semester,
      sks: m.sks,
      dosen: m.dosen,
      prodi: m.prodi,
      deskripsi: m.deskripsi,
      warna: m.warna,
      ikon: m.ikon,
      aktif: m.aktif,
      jumlahCatatan: sql<number>`coalesce(count(${c.id}), 0)::int`,
    })
    .from(m)
    .leftJoin(c, and(eq(c.matkul, m.slug), eq(c.status, "Disetujui")))
    .where(eq(m.slug, slug))
    .groupBy(m.slug);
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

export async function DELETE(req: Request, ctx: RouteContext<"/api/matkul/[slug]">) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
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

import { after } from "next/server";
import { bacaBody, balas } from "@/lib/api";
import { wajibAdmin } from "@/lib/auth";
import { bersihkanBerkasTerhapus } from "@/lib/catatan";
import { moderasi, riwayatModerasi } from "@/lib/moderasi";
import { emailkanNotifikasi } from "@/lib/notifikasi";
import { SKEMA } from "@/lib/validasi";

/** Riwayat keputusan: aksi, alasan, waktu, dan adminnya (null = otomatis). */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]/moderasi">) {
  const admin = await wajibAdmin();
  return admin instanceof Response ? admin : Response.json(await riwayatModerasi((await ctx.params).id));
}

/** { aksi: setujui | tolak | sembunyikan | hapus | pulihkan, alasan, versi }; versi = `diperbarui` yang dilihat admin, wajib untuk setujui dan tolak. */
export async function POST(req: Request, ctx: RouteContext<"/api/catatan/[id]/moderasi">) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const d = await bacaBody(req, SKEMA.moderasiCatatan);
  if (d instanceof Response) return d;
  after(emailkanNotifikasi);
  after(() => bersihkanBerkasTerhapus());
  return balas(async () => Response.json(await moderasi(admin.id, (await ctx.params).id, d.aksi, d.alasan, d.versi)));
}

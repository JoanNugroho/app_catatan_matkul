import { after } from "next/server";
import { bacaBody, balas } from "@/lib/api";
import { wajibAdmin } from "@/lib/auth";
import { bersihkanBerkasTerhapus } from "@/lib/catatan";
import { tanganiLaporan } from "@/lib/laporan";
import { emailkanNotifikasi } from "@/lib/notifikasi";
import { SKEMA } from "@/lib/validasi";

/** Tangani semua laporan terbuka catatan ini: { aksi: tolak | sembunyikan | hapus, alasan }. */
export async function POST(req: Request, ctx: RouteContext<"/api/catatan/[id]/laporan">) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const d = await bacaBody(req, SKEMA.moderasiLaporan);
  if (d instanceof Response) return d;
  after(emailkanNotifikasi);
  after(() => bersihkanBerkasTerhapus());
  return balas(async () => Response.json(await tanganiLaporan(admin.id, (await ctx.params).id, d.aksi, d.alasan)));
}

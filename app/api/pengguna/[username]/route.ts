import { bacaBodyParsial, balas } from "@/lib/api";
import { wajibAdmin } from "@/lib/auth";
import { aturPengguna } from "@/lib/pengguna";
import { SKEMA } from "@/lib/validasi";

/** Admin: { aktif?: boolean, peran?: mahasiswa | admin }. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/pengguna/[username]">) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const d = await bacaBodyParsial(req, SKEMA.aturPengguna);
  if (d instanceof Response) return d;
  return balas(async () => Response.json(await aturPengguna(admin.id, (await ctx.params).username, d)));
}

import { idAngka, tidakAda, tolakLintasSitus } from "@/lib/api";
import { wajibLogin } from "@/lib/auth";
import { tandaiDibaca } from "@/lib/notifikasi";

/** Tandai satu notifikasi sudah dibaca. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/notifikasi/[id]">) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const id = idAngka((await ctx.params).id);
  return id && (await tandaiDibaca(u.id, id)) ? new Response(null, { status: 204 }) : tidakAda();
}

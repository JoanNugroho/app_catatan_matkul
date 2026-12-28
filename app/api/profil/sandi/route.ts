import { bacaBody, balas } from "@/lib/api";
import { tokenSesi, wajibLogin } from "@/lib/auth";
import { gantiSandi } from "@/lib/profil";
import { SKEMA } from "@/lib/validasi";

/** { sandiLama, password }. Perangkat lain dikeluarkan. */
export async function POST(req: Request) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const d = await bacaBody(req, SKEMA.gantiSandi);
  if (d instanceof Response) return d;
  return balas(async () => {
    await gantiSandi(u.id, (await tokenSesi()) ?? "", d.sandiLama, d.password);
    return new Response(null, { status: 204 });
  });
}

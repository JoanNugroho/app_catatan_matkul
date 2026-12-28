import { tidakAda } from "@/lib/api";
import { ambilFoto } from "@/lib/profil";

/** Foto profil publik. */
export async function GET(_req: Request, ctx: RouteContext<"/api/pengguna/[username]/foto">) {
  const foto = await ambilFoto((await ctx.params).username);
  if (!foto) return tidakAda();
  return new Response(new Uint8Array(foto.data), {
    headers: { "content-type": foto.tipe, "x-content-type-options": "nosniff", "cache-control": "public, max-age=300" },
  });
}

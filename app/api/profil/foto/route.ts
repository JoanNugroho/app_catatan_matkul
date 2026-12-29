import { bacaBiner, balas, tolakLintasSitus } from "@/lib/api";
import { wajibLogin } from "@/lib/auth";
import { fotoKebesaran, hapusFoto, MAKS_FOTO, simpanFoto } from "@/lib/profil";

/** Body berisi berkasnya langsung: fetch("/api/profil/foto", { method: "PUT", body: file }). */
export async function PUT(req: Request) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  return balas(async () => {
    const data = await bacaBiner(req, MAKS_FOTO);
    if (!data) throw fotoKebesaran();
    return Response.json(await simpanFoto(u.id, data));
  });
}

export async function DELETE(req: Request) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  await hapusFoto(u.id);
  return new Response(null, { status: 204 });
}

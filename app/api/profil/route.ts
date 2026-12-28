import { bacaBodyParsial, balas } from "@/lib/api";
import { wajibLogin } from "@/lib/auth";
import { profilSaya, ubahProfil } from "@/lib/profil";
import { SKEMA } from "@/lib/validasi";

/** Data diri sendiri, termasuk email. */
export async function GET() {
  const u = await wajibLogin();
  return u instanceof Response ? u : balas(async () => Response.json(await profilSaya(u.id)));
}

/** Ubah nama, prodi, atau angkatan. */
export async function PATCH(req: Request) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const d = await bacaBodyParsial(req, SKEMA.profil);
  if (d instanceof Response) return d;
  return balas(async () => Response.json(await ubahProfil(u.id, d)));
}

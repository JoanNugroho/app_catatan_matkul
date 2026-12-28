import { masukAkun } from "@/lib/akun";
import { bacaBody, balas } from "@/lib/api";
import { buatSesi } from "@/lib/auth";
import { SKEMA } from "@/lib/validasi";

export async function POST(req: Request) {
  const d = await bacaBody(req, SKEMA.masuk);
  if (d instanceof Response) return d;
  return balas(async () => {
    const u = await masukAkun(d.email, d.password);
    await buatSesi(u.id);
    return Response.json(u);
  });
}

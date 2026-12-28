import { bacaBody, balas } from "@/lib/api";
import { SKEMA } from "@/lib/validasi";
import { resetSandi } from "@/lib/verifikasi";

/** { token, password } dari tautan email. */
export async function POST(req: Request) {
  const d = await bacaBody(req, SKEMA.resetSandi);
  if (d instanceof Response) return d;
  return balas(async () => {
    await resetSandi(d.token, d.password);
    return new Response(null, { status: 204 });
  });
}

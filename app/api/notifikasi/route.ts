import { tolakLintasSitus } from "@/lib/api";
import { wajibLogin } from "@/lib/auth";
import { daftarNotifikasi, tandaiDibaca } from "@/lib/notifikasi";

/** 50 notifikasi terbaru milik sendiri beserta jumlah yang belum dibaca. */
export async function GET() {
  const u = await wajibLogin();
  return u instanceof Response ? u : Response.json(await daftarNotifikasi(u.id));
}

/** Tandai semua sudah dibaca. */
export async function PATCH(req: Request) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  await tandaiDibaca(u.id);
  return new Response(null, { status: 204 });
}

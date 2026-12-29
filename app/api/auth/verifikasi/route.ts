import type { NextRequest } from "next/server";
import { balas, tolakLintasSitus } from "@/lib/api";
import { wajibLogin } from "@/lib/auth";
import { tautan } from "@/lib/email";
import { mintaVerifikasi, verifikasiEmail } from "@/lib/verifikasi";

/** Dibuka dari tautan di email; lanjut ke /verifikasi dengan ?hasil=berhasil atau gagal. */
export async function GET(req: NextRequest) {
  const ok = await verifikasiEmail(req.nextUrl.searchParams.get("token") ?? "");
  return Response.redirect(tautan(`/verifikasi?hasil=${ok ? "berhasil" : "gagal"}`), 303);
}

/** Kirim ulang tautan verifikasi ke email sendiri. */
export async function POST(req: Request) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  return balas(async () => {
    await mintaVerifikasi(u.id);
    return new Response(null, { status: 204 });
  });
}

import { after } from "next/server";
import { bacaBody } from "@/lib/api";
import { SKEMA } from "@/lib/validasi";
import { mintaReset } from "@/lib/verifikasi";

/** Jawabannya selalu sama, dan pencariannya jalan setelah respons, supaya email terdaftar tidak bisa ditebak. */
export async function POST(req: Request) {
  const d = await bacaBody(req, SKEMA.lupaSandi);
  if (d instanceof Response) return d;
  after(() => mintaReset(d.email));
  return Response.json({ pesan: "Kalau email itu terdaftar, tautan reset sudah dikirim. Tautannya berlaku 1 jam." });
}

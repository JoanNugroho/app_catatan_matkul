import { after } from "next/server";
import { daftarAkun } from "@/lib/akun";
import { bacaBody, balas } from "@/lib/api";
import { buatSesi } from "@/lib/auth";
import { wajibVerifikasi } from "@/lib/email";
import { SKEMA } from "@/lib/validasi";
import { mintaVerifikasi } from "@/lib/verifikasi";

export async function POST(req: Request) {
  const d = await bacaBody(req, SKEMA.daftar);
  if (d instanceof Response) return d;
  return balas(async () => {
    const u = await daftarAkun(d);
    const verifikasi = wajibVerifikasi();
    if (verifikasi) after(() => mintaVerifikasi(u.id));
    await buatSesi(u.id);
    return Response.json({ ...u, wajibVerifikasi: verifikasi }, { status: 201 });
  });
}

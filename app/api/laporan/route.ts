import { after, type NextRequest } from "next/server";
import { bacaBody, balas } from "@/lib/api";
import { wajibAdmin, wajibLogin } from "@/lib/auth";
import { buatLaporan, daftarLaporan } from "@/lib/laporan";
import { emailkanNotifikasi } from "@/lib/notifikasi";
import { SKEMA, STATUS_LAPORAN } from "@/lib/validasi";

/** Admin: laporan dikelompokkan per catatan, ?status=Terbuka untuk menyaring. */
export async function GET(req: NextRequest) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  return Response.json(await daftarLaporan(STATUS_LAPORAN.find((s) => s === req.nextUrl.searchParams.get("status"))));
}

/** Pengguna yang login melaporkan catatan. */
export async function POST(req: Request) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const d = await bacaBody(req, SKEMA.laporan);
  if (d instanceof Response) return d;
  after(emailkanNotifikasi);
  return balas(async () => Response.json(await buatLaporan(u.id, d), { status: 201 }));
}

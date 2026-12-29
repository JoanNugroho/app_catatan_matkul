import type { NextRequest } from "next/server";
import { idAngka } from "@/lib/api";
import { wajibAdmin } from "@/lib/auth";
import { cariPengguna } from "@/lib/pengguna";
import { tanpaNul } from "@/lib/validasi";

/** Admin: ?cari=nama, username, atau email &halaman=1 (20 per halaman). */
export async function GET(req: NextRequest) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const q = req.nextUrl.searchParams;
  return Response.json(await cariPengguna(tanpaNul(q.get("cari") ?? ""), idAngka(q.get("halaman") ?? "") ?? 1));
}

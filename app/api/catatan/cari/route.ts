import type { NextRequest } from "next/server";
import { penggunaSaatIni } from "@/lib/auth";
import { db } from "@/lib/db";
import { cariCatatan, parseFilterCatatan } from "@/lib/pencarian";

/**
 * Pencarian, filter, pengurutan, dan paginasi 20 catatan per halaman (SKPL-F-10, F-11).
 * Selalu mengembalikan struktur `{ data, halaman, batas, total, totalHalaman, filter, saran }`.
 */
export async function GET(req: NextRequest) {
  const u = await penggunaSaatIni();
  const filter = parseFilterCatatan(req.nextUrl.searchParams, u?.peran === "admin");
  const hasil = await cariCatatan(await db(), filter);
  return Response.json(hasil);
}

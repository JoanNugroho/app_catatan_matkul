import type { NextRequest } from "next/server";
import { wajibAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { ambilStatistikAdmin } from "@/lib/statistik";

/**
 * Statistik 30 hari terakhir untuk dasbor admin (SKPL-F-24, NF-12).
 * Query opsional: ?hari=30 (1–365).
 */
export async function GET(req: NextRequest) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;

  const hariRaw = Number.parseInt(req.nextUrl.searchParams.get("hari") ?? "30", 10);
  const hari = Number.isFinite(hariRaw) ? hariRaw : 30;

  const data = await ambilStatistikAdmin(await db(), hari);
  return Response.json(data);
}

import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ambilLeaderboard } from "@/lib/leaderboard";

/**
 * Leaderboard 10 besar kontributor per bulan berdasarkan catatan disetujui & rating (SKPL-F-23, AB-13).
 * Query opsional: ?bulan=YYYY-MM, ?periode=semua, ?batas=10
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const bulan = sp.get("bulan");
  const semuaWaktu = sp.get("periode")?.trim().toLowerCase() === "semua";
  const batasRaw = Number.parseInt(sp.get("batas") ?? "10", 10);
  const batas = Number.isFinite(batasRaw) ? batasRaw : 10;

  const hasil = await ambilLeaderboard(await db(), { bulan, semuaWaktu, batas });
  if (!hasil.ok) {
    return Response.json({ pesan: hasil.pesan }, { status: 400 });
  }
  return Response.json(hasil.data);
}

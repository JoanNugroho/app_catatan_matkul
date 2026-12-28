import { asc } from "drizzle-orm";
import { connection } from "next/server";
import { sinkronkanBadge } from "@/lib/badge";
import { db, schema } from "@/lib/db";

const b = schema.badge;

/** Daftar seluruh definisi badge kontributor yang tersedia (SKPL-F-22). */
export async function GET() {
  await connection();
  const conn = await db();
  await sinkronkanBadge(conn);
  const rows = await conn
    .select({
      id: b.id,
      kode: b.kode,
      nama: b.nama,
      deskripsi: b.deskripsi,
      syarat: b.syarat,
    })
    .from(b)
    .orderBy(asc(b.id));
  return Response.json(rows);
}

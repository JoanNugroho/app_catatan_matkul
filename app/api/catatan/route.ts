import { asc, desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { bacaBody, balas } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { buatCatatan } from "@/lib/catatan";
import { db, schema } from "@/lib/db";
import { SKEMA, STATUS_CATATAN } from "@/lib/validasi";

const { catatan: c, mataKuliah: m, pengguna: p } = schema;

/** Publik: hanya yang disetujui. Admin: semua, bisa disaring ?status=Menunggu. */
export async function GET(req: NextRequest) {
  const u = await penggunaSaatIni();
  const minta = req.nextUrl.searchParams.get("status");
  const status =
    u?.peran === "admin"
      ? STATUS_CATATAN.find((s) => s === minta)
      : "Disetujui";
  const rows = await (await db())
    .select({
      id: c.id,
      judul: c.judul,
      pertemuan: c.pertemuan,
      status: c.status,
      dibuat: c.dibuat,
      matkul: { slug: m.slug, nama: m.nama, warna: m.warna, ikon: m.ikon },
      penulis: { username: p.username, nama: p.nama },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .where(status ? eq(c.status, status) : undefined)
    // antrean moderasi: yang paling lama menunggu di atas (SKPL-F-16)
    .orderBy(status === "Menunggu" ? asc(c.dibuat) : desc(c.dibuat));
  return Response.json(rows);
}

export async function POST(req: Request) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const d = await bacaBody(req, SKEMA.catatan);
  if (d instanceof Response) return d;
  return balas(async () => Response.json(await buatCatatan(u.id, d), { status: 201 }));
}

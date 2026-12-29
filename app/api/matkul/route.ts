import { and, asc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { bacaBody, FK, idAngka, konflik, UNIK } from "@/lib/api";
import { penggunaSaatIni, wajibAdmin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { escapeLike } from "@/lib/pencarian";
import { SKEMA, slugify, tanpaNul } from "@/lib/validasi";

const { mataKuliah: m, catatan: c } = schema;

/**
 * Daftar mata kuliah beserta jumlah catatan yang disetujui (SKPL-F-09).
 * Mendukung saringan opsional ?semester=3, ?prodi=..., ?q=... Yang nonaktif hanya terlihat admin.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const sem = idAngka(sp.get("semester") ?? "");
  const prodi = tanpaNul(sp.get("prodi") ?? "").trim();
  const q = tanpaNul(sp.get("q") ?? "").trim();

  const kondisi: SQL[] = [];
  if ((await penggunaSaatIni())?.peran !== "admin") kondisi.push(eq(m.aktif, true));
  if (sem) kondisi.push(eq(m.semester, sem));
  if (prodi) kondisi.push(eq(m.prodi, prodi));
  if (q) {
    const pola = `%${escapeLike(q)}%`;
    kondisi.push(or(ilike(m.nama, pola), ilike(m.kode, pola), ilike(m.prodi, pola))!);
  }

  const rows = await (await db())
    .select({
      slug: m.slug,
      kode: m.kode,
      nama: m.nama,
      semester: m.semester,
      sks: m.sks,
      dosen: m.dosen,
      prodi: m.prodi,
      deskripsi: m.deskripsi,
      warna: m.warna,
      ikon: m.ikon,
      aktif: m.aktif,
      jumlahCatatan: sql<number>`coalesce(count(${c.id}), 0)::int`,
    })
    .from(m)
    .leftJoin(c, and(eq(c.matkul, m.slug), eq(c.status, "Disetujui")))
    .where(kondisi.length ? and(...kondisi) : undefined)
    .groupBy(m.slug)
    .orderBy(asc(m.semester), asc(m.kode));

  return Response.json(rows);
}

export async function POST(req: Request) {
  const admin = await wajibAdmin();
  if (admin instanceof Response) return admin;
  const d = await bacaBody(req, SKEMA.matkul);
  if (d instanceof Response) return d;
  try {
    const [row] = await (await db())
      .insert(m)
      .values({ ...d, slug: slugify(d.nama) || d.kode.toLowerCase() })
      .returning();
    return Response.json(row, { status: 201 });
  } catch (e) {
    return konflik(e, {
      [UNIK]: "Kode atau nama mata kuliah sudah dipakai.",
      [FK]: `Semester ${d.semester} belum ada. Tambahkan dulu.`,
    });
  }
}

import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { wajibLogin } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { MAKS_HALAMAN } from "@/lib/pencarian";
import { STATUS_CATATAN } from "@/lib/validasi";

const { catatan: c, mataKuliah: m, rating: r, logModerasi: l } = schema;

/** Daftar catatan milik kontributor yang sedang login beserta statusnya (SKPL-F-07, UI-07). */
export async function GET(req: NextRequest) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  const sp = req.nextUrl.searchParams;
  const status = STATUS_CATATAN.find((s) => s === sp.get("status"));
  const halaman = Math.min(MAKS_HALAMAN, Math.max(1, Number.parseInt(sp.get("halaman") ?? "1", 10) || 1));
  const batas = Math.min(50, Math.max(1, Number.parseInt(sp.get("batas") ?? "20", 10) || 20));
  const offset = (halaman - 1) * batas;

  // yang sudah dihapus tidak ditampilkan lagi ke penulisnya
  const kondisi = and(eq(c.penulis, u.id), ne(c.status, "Dihapus"), status && eq(c.status, status));
  const conn = await db();

  const [{ total }] = await conn.select({ total: count() }).from(c).where(kondisi);
  const jumlahRatingSql = sql<number>`coalesce(count(${r.pengguna}), 0)::int`;

  const rows = await conn
    .select({
      id: c.id,
      judul: c.judul,
      ringkasan: c.ringkasan,
      deskripsi: c.deskripsi,
      tahunAjaran: c.tahunAjaran,
      pertemuan: c.pertemuan,
      tag: c.tag,
      status: c.status,
      tipeBerkas: c.tipeBerkas,
      ukuranByte: c.ukuranByte,
      namaBerkasAsli: c.namaBerkasAsli,
      adaBerkas: sql<boolean>`${c.pathBerkas} is not null`,
      jumlahUnduhan: c.jumlahUnduhan,
      jumlahRating: jumlahRatingSql,
      // supaya kontributor tahu apa yang harus diperbaiki (AB-10)
      alasan: sql<string | null>`case when ${c.status} in ('Ditolak', 'Disembunyikan') then
        (select ${l.alasan} from ${l} where ${l.catatan} = ${c.id} order by ${l.id} desc limit 1) end`,
      dibaca: c.dibaca,
      dibuat: c.dibuat,
      diperbarui: c.diperbarui,
      matkul: {
        slug: m.slug,
        kode: m.kode,
        nama: m.nama,
        semester: m.semester,
        warna: m.warna,
        ikon: m.ikon,
      },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .leftJoin(r, eq(r.catatan, c.id))
    .where(kondisi)
    .groupBy(c.id, m.slug)
    .orderBy(desc(c.diperbarui), desc(c.dibuat))
    .limit(batas)
    .offset(offset);

  return Response.json({
    data: rows.map((row) => ({
      ...row,
      berkasUrl: row.adaBerkas ? `/api/catatan/${row.id}/berkas` : null,
      unduhUrl: row.adaBerkas ? `/api/catatan/${row.id}/unduh` : null,
    })),
    halaman,
    batas,
    total,
    totalHalaman: Math.max(1, Math.ceil(total / batas)),
  });
}

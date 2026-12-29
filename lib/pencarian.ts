import { and, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "./db";
import * as schema from "./db/schema";
import { urlFoto } from "./format";
import {
  STATUS_CATATAN,
  tanpaNul,
  TIPE_BERKAS,
  URUTAN_CATATAN,
  type TipeBerkas,
  type UrutanCatatan,
} from "./validasi";

const { catatan: c, mataKuliah: m, pengguna: p, rating: r } = schema;

export const BATAS_PER_HALAMAN = 20;
export const MAKS_BATAS_PER_HALAMAN = 50;
// di atas ini OFFSET bisa melampaui batas bilangan database
export const MAKS_HALAMAN = 10_000;

export type StatusCatatan = (typeof STATUS_CATATAN)[number];

export interface FilterCatatan {
  q?: string;
  matkul?: string;
  semester?: number;
  tahunAjaran?: string;
  tipeBerkas?: TipeBerkas;
  penulis?: string;
  status?: StatusCatatan;
  urut: UrutanCatatan;
  halaman: number;
  batas: number;
}

/** Escape wildcard SQL LIKE/ILIKE agar pencarian tetap aman dan akurat (NF-13). */
export function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, "\\$&");
}

/** Pecah kata kunci menjadi maksimal 6 token unik agar pencarian multi-kata tetap cepat (NF-02). */
export function pecahKataKunci(q: string | undefined) {
  if (!q) return [];
  const bersih = q.trim().slice(0, 120);
  if (!bersih) return [];
  return [...new Set(bersih.split(/\s+/).filter(Boolean))].slice(0, 6);
}

/** Parse parameter pencarian, filter, urutan, dan paginasi dari URLSearchParams (SKPL-F-10, F-11). */
export function parseFilterCatatan(mentah: URLSearchParams, admin: boolean): FilterCatatan {
  const sp = new URLSearchParams([...mentah].map(([k, v]) => [k, tanpaNul(v)]));
  const q = sp.get("q")?.trim().slice(0, 120) || undefined;
  const matkul = sp.get("matkul")?.trim() || undefined;
  const rawSem = sp.get("semester");
  const semNum = rawSem ? Number(rawSem) : NaN;
  const semester = Number.isInteger(semNum) && semNum >= 1 && semNum <= 14 ? semNum : undefined;

  const tahunAjaran = (sp.get("tahunAjaran") ?? sp.get("tahun_ajaran"))?.trim() || undefined;
  const rawTipe = (sp.get("tipeBerkas") ?? sp.get("tipe_berkas"))?.trim().toLowerCase();
  const tipeBerkas = TIPE_BERKAS.find((t) => t === rawTipe);

  const penulis = sp.get("penulis")?.trim().toLowerCase() || undefined;
  const rawUrut = sp.get("urut")?.trim().toLowerCase();
  const urut: UrutanCatatan = URUTAN_CATATAN.find((u) => u === rawUrut) ?? "terbaru";

  const mintaStatus = sp.get("status");
  const status: StatusCatatan | undefined = admin
    ? STATUS_CATATAN.find((s) => s === mintaStatus)
    : "Disetujui";

  const halaman = Math.min(MAKS_HALAMAN, Math.max(1, Number.parseInt(sp.get("halaman") ?? "1", 10) || 1));
  const batasRaw = Number.parseInt(sp.get("batas") ?? String(BATAS_PER_HALAMAN), 10);
  const batas = Number.isFinite(batasRaw)
    ? Math.min(MAKS_BATAS_PER_HALAMAN, Math.max(1, batasRaw))
    : BATAS_PER_HALAMAN;

  return { q, matkul, semester, tahunAjaran, tipeBerkas, penulis, status, urut, halaman, batas };
}

/** Cek apakah request meminta mode pencarian/filter/paginasi alih-alih daftar ringkas admin. */
export function adaParamPencarian(sp: URLSearchParams) {
  const kunci = [
    "q",
    "matkul",
    "semester",
    "tahunAjaran",
    "tahun_ajaran",
    "tipeBerkas",
    "tipe_berkas",
    "penulis",
    "urut",
    "halaman",
    "batas",
    "paginasi",
  ];
  return kunci.some((k) => sp.has(k));
}

/** Query utama pencarian, filter, pengurutan, dan paginasi 20 catatan/halaman (SKPL-F-10, F-11). */
export async function cariCatatan(conn: Db, filter: FilterCatatan) {
  const kondisi: SQL[] = [];

  if (filter.status) kondisi.push(eq(c.status, filter.status));
  if (filter.matkul) kondisi.push(eq(c.matkul, filter.matkul));
  if (filter.semester) kondisi.push(eq(m.semester, filter.semester));
  if (filter.tahunAjaran) kondisi.push(eq(c.tahunAjaran, filter.tahunAjaran));
  if (filter.tipeBerkas) kondisi.push(eq(c.tipeBerkas, filter.tipeBerkas));
  if (filter.penulis) kondisi.push(eq(p.username, filter.penulis));

  const token = pecahKataKunci(filter.q);
  for (const tok of token) {
    const pola = `%${escapeLike(tok)}%`;
    kondisi.push(
      or(
        ilike(c.judul, pola),
        ilike(c.deskripsi, pola),
        ilike(c.ringkasan, pola),
        ilike(m.nama, pola),
        ilike(m.kode, pola),
        sql`array_to_string(${c.tag}, ' ') ilike ${pola}`,
      )!,
    );
  }

  const whereClause = kondisi.length ? and(...kondisi) : undefined;

  const [{ total }] = await conn
    .select({ total: count() })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .where(whereClause);

  const jumlahRatingSql = sql<number>`coalesce(count(${r.pengguna}), 0)::int`;

  // `disukai` disamakan dengan jumlah rating setiap kali rating berubah, dan itu juga angka yang ditampilkan
  const urutan =
    filter.urut === "rating"
      ? [desc(c.disukai), desc(c.dibuat)]
      : filter.urut === "unduhan"
        ? [desc(c.jumlahUnduhan), desc(c.dibuat)]
        : [desc(c.dibuat)];

  const offset = (filter.halaman - 1) * filter.batas;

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
      disukai: c.disukai,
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
      penulis: {
        username: p.username,
        nama: p.nama,
        warna: p.warna,
        fotoDiubah: p.fotoDiubah,
      },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .leftJoin(r, eq(r.catatan, c.id))
    .where(whereClause)
    .groupBy(c.id, m.slug, p.id)
    .orderBy(...urutan)
    .limit(filter.batas)
    .offset(offset);

  // SKPL-F-10: bila tidak ada hasil, berikan saran mata kuliah terkait dan tautan jelajah
  let saran: {
    matkul: { slug: string; kode: string; nama: string; semester: number; jumlahCatatan: number }[];
    tautanJelajah: string;
  } | null = null;

  if (total === 0) {
    const kondisiSaran = token.length
      ? or(...token.map((t) => or(ilike(m.nama, `%${escapeLike(t)}%`), ilike(m.kode, `%${escapeLike(t)}%`))!))
      : undefined;

    const jumlahCatatanSql = sql<number>`coalesce(count(${c.id}), 0)::int`;
    let matkulSaran = await conn
      .select({
        slug: m.slug,
        kode: m.kode,
        nama: m.nama,
        semester: m.semester,
        jumlahCatatan: jumlahCatatanSql,
      })
      .from(m)
      .leftJoin(c, and(eq(c.matkul, m.slug), eq(c.status, "Disetujui")))
      .where(and(eq(m.aktif, true), kondisiSaran))
      .groupBy(m.slug)
      .orderBy(desc(jumlahCatatanSql), m.nama)
      .limit(5);

    if (!matkulSaran.length) {
      matkulSaran = await conn
        .select({
          slug: m.slug,
          kode: m.kode,
          nama: m.nama,
          semester: m.semester,
          jumlahCatatan: jumlahCatatanSql,
        })
        .from(m)
        .leftJoin(c, and(eq(c.matkul, m.slug), eq(c.status, "Disetujui")))
        .where(eq(m.aktif, true))
        .groupBy(m.slug)
        .orderBy(desc(jumlahCatatanSql), m.nama)
        .limit(5);
    }

    saran = {
      matkul: matkulSaran,
      tautanJelajah: "/matkul",
    };
  }

  return {
    data: rows.map(({ penulis: { fotoDiubah, ...penulis }, ...row }) => ({
      ...row,
      penulis: { ...penulis, foto: urlFoto(penulis.username, fotoDiubah) },
      berkasUrl: row.adaBerkas ? `/api/catatan/${row.id}/berkas` : null,
      unduhUrl: row.adaBerkas ? `/api/catatan/${row.id}/unduh` : null,
    })),
    halaman: filter.halaman,
    batas: filter.batas,
    total,
    totalHalaman: Math.max(1, Math.ceil(total / filter.batas)),
    filter: {
      q: filter.q ?? null,
      matkul: filter.matkul ?? null,
      semester: filter.semester ?? null,
      tahunAjaran: filter.tahunAjaran ?? null,
      tipeBerkas: filter.tipeBerkas ?? null,
      penulis: filter.penulis ?? null,
      urut: filter.urut,
    },
    saran,
  };
}

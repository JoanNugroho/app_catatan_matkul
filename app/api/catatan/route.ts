import { randomBytes } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { bacaBody } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { buatKunciBerkas, hapusBerkas, simpanBerkas, validasiDanProsesBerkas } from "@/lib/berkas";
import { db, schema } from "@/lib/db";
import { adaParamPencarian, cariCatatan, parseFilterCatatan } from "@/lib/pencarian";
import { periksa, SKEMA, slugify, STATUS_CATATAN } from "@/lib/validasi";

const { catatan: c, mataKuliah: m, pengguna: p, rating: r } = schema;

/**
 * - Jika ada parameter pencarian/filter/paginasi (?q=, ?matkul=, ?semester=, ?tahunAjaran=,
 *   ?tipeBerkas=, ?urut=, ?halaman=, ?batas=, ?paginasi=1): kembalikan objek paginasi 20/halaman (SKPL-F-10, F-11).
 * - Tanpa parameter tersebut (mis. panel admin `?status=Ditinjau`): kembalikan array agar kompatibel.
 */
export async function GET(req: NextRequest) {
  const u = await penggunaSaatIni();
  const sp = req.nextUrl.searchParams;
  const conn = await db();

  if (adaParamPencarian(sp)) {
    const filter = parseFilterCatatan(sp, u?.peran === "admin");
    return Response.json(await cariCatatan(conn, filter));
  }

  const minta = sp.get("status");
  const status =
    u?.peran === "admin"
      ? STATUS_CATATAN.find((s) => s === minta)
      : "Terverifikasi";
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
      dibuat: c.dibuat,
      matkul: { slug: m.slug, kode: m.kode, nama: m.nama, semester: m.semester, warna: m.warna, ikon: m.ikon },
      penulis: { username: p.username, nama: p.nama },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .leftJoin(r, eq(r.catatan, c.id))
    .where(status ? eq(c.status, status) : undefined)
    .groupBy(c.id, m.slug, p.id)
    .orderBy(desc(c.dibuat));

  return Response.json(
    rows.map((row) => ({
      ...row,
      berkasUrl: row.adaBerkas ? `/api/catatan/${row.id}/berkas` : null,
      unduhUrl: row.adaBerkas ? `/api/catatan/${row.id}/unduh` : null,
    })),
  );
}

/**
 * Unggah catatan baru (SKPL-F-06, F-08, AB-01–AB-04).
 * - multipart/form-data: unggah berkas PDF/JPG/PNG ≤ 10 MB + metadata wajib + pernyataan karya sendiri.
 * - application/json: dipertahankan untuk kompatibilitas form catatan teks yang sudah ada.
 */
export async function POST(req: Request) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  const tipeKonten = req.headers.get("content-type") ?? "";

  if (tipeKonten.includes("multipart/form-data")) {
    const fd = await req.formData().catch(() => null);
    if (!fd) {
      return Response.json({ pesan: "Format formulir tidak valid." }, { status: 400 });
    }

    const rawFile = fd.get("berkas") ?? fd.get("file");
    const berkas = rawFile instanceof File ? rawFile : null;

    const valid = periksa(SKEMA.catatanBerkas, {
      matkul: fd.get("matkul"),
      judul: fd.get("judul"),
      deskripsi: fd.get("deskripsi") ?? "",
      tahunAjaran: fd.get("tahunAjaran") ?? fd.get("tahun_ajaran"),
      pertemuan: fd.get("pertemuan") ?? undefined,
      tag: fd.get("tag") ?? "",
      pernyataanKaryaSendiri:
        fd.get("pernyataanKaryaSendiri") ?? fd.get("pernyataan_karya_sendiri"),
    });

    if (!valid.ok || !berkas) {
      const galat: Record<string, string> = valid.ok ? {} : { ...valid.galat };
      if (!berkas) galat.berkas = "Pilih berkas PDF, JPG, JPEG, atau PNG terlebih dahulu.";
      return Response.json({ pesan: "Data tidak valid.", galat }, { status: 400 });
    }

    const d = valid.data;
    const conn = await db();
    const [adaMatkul] = await conn
      .select({ slug: m.slug, semester: m.semester })
      .from(m)
      .where(eq(m.slug, d.matkul));
    if (!adaMatkul) {
      return Response.json(
        { pesan: "Data tidak valid.", galat: { matkul: "Mata kuliah tidak ditemukan." } },
        { status: 400 },
      );
    }

    const rawSemester = fd.get("semester");
    if (rawSemester !== null && String(rawSemester).trim() !== "") {
      const sem = Number(rawSemester);
      if (!Number.isInteger(sem) || sem < 1 || sem > 14) {
        return Response.json(
          { pesan: "Data tidak valid.", galat: { semester: "Semester harus bilangan bulat 1–14." } },
          { status: 400 },
        );
      }
    }

    const proses = await validasiDanProsesBerkas(berkas);
    if (!proses.ok) {
      return Response.json(
        { pesan: proses.pesan, galat: { berkas: proses.pesan } },
        { status: proses.status ?? 400 },
      );
    }

    const id = `${slugify(d.judul) || "catatan"}-${randomBytes(3).toString("hex")}`;
    const kunci = buatKunciBerkas(id, proses.tipe);
    await simpanBerkas(kunci, proses.buffer);

    try {
      const [row] = await conn
        .insert(c)
        .values({
          id,
          judul: d.judul,
          ringkasan: (d.deskripsi || d.judul).slice(0, 160),
          deskripsi: d.deskripsi,
          tahunAjaran: d.tahunAjaran,
          matkul: d.matkul,
          penulis: u.id,
          pertemuan: d.pertemuan,
          tag: d.tag,
          status: "Ditinjau",
          pathBerkas: kunci,
          namaBerkasAsli: proses.namaAsli,
          tipeBerkas: proses.tipe,
          ukuranByte: proses.ukuranByte,
          pernyataanKaryaSendiri: true,
          isi: [],
        })
        .returning({
          id: c.id,
          status: c.status,
          tipeBerkas: c.tipeBerkas,
          ukuranByte: c.ukuranByte,
        });

      return Response.json(
        {
          ...row,
          ukuranAsliByte: proses.ukuranAsliByte,
          terkompresi: proses.terkompresi,
          berkasUrl: `/api/catatan/${row.id}/berkas`,
        },
        { status: 201 },
      );
    } catch (e) {
      await hapusBerkas(kunci).catch(() => {});
      throw e;
    }
  }

  const d = await bacaBody(req, SKEMA.catatan);
  if (d instanceof Response) return d;
  const conn = await db();
  // validasi kategori: mata kuliah harus terdaftar
  const [ada] = await conn.select({ slug: m.slug }).from(m).where(eq(m.slug, d.matkul));
  if (!ada) {
    return Response.json(
      { pesan: "Data tidak valid.", galat: { matkul: "Mata kuliah tidak ditemukan." } },
      { status: 400 },
    );
  }
  const paragraf = d.isi.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  const [row] = await conn
    .insert(c)
    .values({
      id: `${slugify(d.judul) || "catatan"}-${randomBytes(3).toString("hex")}`,
      judul: d.judul,
      ringkasan: paragraf[0].slice(0, 160),
      matkul: d.matkul,
      penulis: u.id,
      pertemuan: d.pertemuan,
      tag: d.tag,
      isi: paragraf.map((teks) => ({ t: "p" as const, teks })),
    })
    .returning({ id: c.id, status: c.status });
  return Response.json(row, { status: 201 });
}

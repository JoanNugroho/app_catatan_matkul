import { randomBytes } from "node:crypto";
import { asc, desc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { balas, tolakLintasSitus } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { buatKunciBerkas, hapusBerkas, simpanBerkas, validasiDanProsesBerkas } from "@/lib/berkas";
import { pastikanMatkulAktif, pastikanTerverifikasi, simpanCatatanBaru } from "@/lib/catatan";
import { db, schema } from "@/lib/db";
import { adaParamPencarian, cariCatatan, parseFilterCatatan } from "@/lib/pencarian";
import { PESAN_ISIAN, periksa, SKEMA, slugify, STATUS_CATATAN } from "@/lib/validasi";

const { catatan: c, mataKuliah: m, pengguna: p, rating: r } = schema;

/**
 * - Jika ada parameter pencarian/filter/paginasi (?q=, ?matkul=, ?semester=, ?tahunAjaran=,
 *   ?tipeBerkas=, ?urut=, ?halaman=, ?batas=, ?paginasi=1): kembalikan objek paginasi 20/halaman (SKPL-F-10, F-11).
 * - Tanpa parameter tersebut (mis. panel admin `?status=Menunggu`): kembalikan array agar kompatibel.
 */
export async function GET(req: NextRequest) {
  const u = await penggunaSaatIni();
  const sp = req.nextUrl.searchParams;
  const minta = sp.get("status");
  // ditolak terang-terangan supaya admin yang baru dicabut tidak melihat catatan Disetujui di bawah saringan lain
  if (minta && minta !== "Disetujui" && u?.peran !== "admin") {
    return Response.json({ pesan: "Khusus admin. Masuk dengan akun admin, atau hapus parameter status." }, { status: 403 });
  }
  const conn = await db();

  if (adaParamPencarian(sp)) {
    const filter = parseFilterCatatan(sp, u?.peran === "admin");
    return Response.json(await cariCatatan(conn, filter));
  }

  const status = u?.peran === "admin" ? STATUS_CATATAN.find((s) => s === minta) : "Disetujui";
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
      diperbarui: c.diperbarui,
      matkul: { slug: m.slug, kode: m.kode, nama: m.nama, semester: m.semester, warna: m.warna, ikon: m.ikon },
      penulis: { username: p.username, nama: p.nama },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .leftJoin(r, eq(r.catatan, c.id))
    .where(status ? eq(c.status, status) : undefined)
    .groupBy(c.id, m.slug, p.id)
    // antrean moderasi: yang paling lama menunggu di atas (SKPL-F-16)
    .orderBy(status === "Menunggu" ? asc(c.dibuat) : desc(c.dibuat));

  return Response.json(
    rows.map((row) => ({
      ...row,
      berkasUrl: row.adaBerkas ? `/api/catatan/${row.id}/berkas` : null,
      unduhUrl: row.adaBerkas ? `/api/catatan/${row.id}/unduh` : null,
    })),
  );
}

/**
 * Unggah catatan baru (SKPL-F-06, F-08, AB-01–AB-05).
 * Hanya multipart/form-data: berkas PDF/JPG/PNG ≤ 10 MB + metadata wajib + pernyataan karya sendiri.
 */
export async function POST(req: Request) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  return u instanceof Response ? u : balas(() => unggah(req, u.id));
}

async function unggah(req: Request, penulisId: number) {
  const tipeKonten = req.headers.get("content-type") ?? "";

  if (!tipeKonten.includes("multipart/form-data")) {
    return Response.json(
      { pesan: "Catatan diunggah sebagai formulir berisi berkas (multipart/form-data). Kirim ulang beserta berkasnya." },
      { status: 415 },
    );
  }

  const conn = await db();
  await pastikanTerverifikasi(conn, penulisId);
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
    return Response.json({ pesan: PESAN_ISIAN, galat }, { status: 400 });
  }

  const d = valid.data;
  await pastikanMatkulAktif(conn, d.matkul);

  const rawSemester = fd.get("semester");
  if (rawSemester !== null && String(rawSemester).trim() !== "") {
    const sem = Number(rawSemester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 14) {
      return Response.json(
        { pesan: PESAN_ISIAN, galat: { semester: "Isi dengan angka 1–14." } },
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
  const pathTersimpan = await simpanBerkas(kunci, proses.buffer);

  try {
    const row = await simpanCatatanBaru(conn, {
      id,
      judul: d.judul,
      ringkasan: (d.deskripsi || d.judul).slice(0, 160),
      deskripsi: d.deskripsi,
      tahunAjaran: d.tahunAjaran,
      matkul: d.matkul,
      penulis: penulisId,
      pertemuan: d.pertemuan,
      tag: d.tag,
      pathBerkas: pathTersimpan,
      namaBerkasAsli: proses.namaAsli,
      tipeBerkas: proses.tipe,
      ukuranByte: proses.ukuranByte,
      isi: [],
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
    await hapusBerkas(pathTersimpan).catch(() => {});
    throw e;
  }
}

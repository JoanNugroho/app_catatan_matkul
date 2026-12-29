import { and, count, eq } from "drizzle-orm";
import { after } from "next/server";
import { balas, tidakAda, tolakLintasSitus } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import {
  buatKunciBerkas,
  hapusBerkas,
  pratinjauTamuDiizinkan,
  simpanBerkas,
  validasiDanProsesBerkas,
} from "@/lib/berkas";
import { bersihkanBerkasTerhapus, bolehLihat, pastikanBelumDihapus, pastikanMatkulAktif } from "@/lib/catatan";
import { db, schema } from "@/lib/db";
import { GalatAturan } from "@/lib/galat";
import { hapusSendiri } from "@/lib/moderasi";
import { emailkanNotifikasi } from "@/lib/notifikasi";
import { PESAN_ISIAN, periksa, SKEMA, type STATUS_CATATAN } from "@/lib/validasi";

const { catatan: c, mataKuliah: m, pengguna: p, rating: r } = schema;

/** Detail lengkap catatan beserta URL pratinjau, unduhan, dan status rating (SKPL-F-12, F-13, F-14). */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const { id } = await ctx.params;
  const conn = await db();
  const [row] = await conn
    .select({
      catatan: c,
      matkulDetail: {
        slug: m.slug,
        kode: m.kode,
        nama: m.nama,
        semester: m.semester,
        prodi: m.prodi,
        warna: m.warna,
        ikon: m.ikon,
      },
      penulisDetail: {
        username: p.username,
        nama: p.nama,
        prodi: p.prodi,
        angkatan: p.angkatan,
        warna: p.warna,
      },
    })
    .from(c)
    .innerJoin(m, eq(m.slug, c.matkul))
    .innerJoin(p, eq(p.id, c.penulis))
    .where(eq(c.id, id));

  const u = await penggunaSaatIni();
  if (!row || !bolehLihat(row.catatan, u)) return tidakAda();

  const [{ jumlahRating }] = await conn
    .select({ jumlahRating: count() })
    .from(r)
    .where(eq(r.catatan, id));

  let sudahRating = false;
  if (u) {
    const [adaRating] = await conn
      .select({ pengguna: r.pengguna })
      .from(r)
      .where(and(eq(r.catatan, id), eq(r.pengguna, u.id)));
    sudahRating = Boolean(adaRating);
  }

  const { pathBerkas, ...catatanPublik } = row.catatan;
  const adaBerkas = Boolean(pathBerkas);

  return Response.json({
    ...catatanPublik,
    adaBerkas,
    berkasUrl: adaBerkas ? `/api/catatan/${id}/berkas` : null,
    unduhUrl: adaBerkas ? `/api/catatan/${id}/unduh` : null,
    dapatPratinjau: adaBerkas && (Boolean(u) || pratinjauTamuDiizinkan()),
    jumlahRating,
    sudahRating,
    bisaRating: Boolean(u) && row.catatan.status === "Disetujui" && row.catatan.penulis !== u?.id,
    matkulDetail: row.matkulDetail,
    penulisDetail: row.penulisDetail,
  });
}

/**
 * Edit catatan milik sendiri (SKPL-F-07): ubah metadata (JSON / multipart) dan/atau ganti berkas (multipart).
 * Mengganti berkas atau isi mengembalikan status menjadi "Menunggu" (AB-02).
 * Keputusan moderasi lewat /api/catatan/[id]/moderasi.
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const { id } = await ctx.params;
  return balas(() => ubah(req, u, id));
}

async function ubah(req: Request, u: { id: number; peran: string }, id: string) {
  const conn = await db();
  const [ada] = await conn.select().from(c).where(eq(c.id, id));
  if (!ada || !bolehLihat(ada, u)) return tidakAda();
  if (u.peran !== "admin" && ada.penulis !== u.id) {
    return Response.json({ pesan: "Bukan catatanmu." }, { status: 403 });
  }
  pastikanBelumDihapus(ada.status);

  const tipeKonten = req.headers.get("content-type") ?? "";

  if (tipeKonten.includes("multipart/form-data")) {
    const fd = await req.formData().catch(() => null);
    if (!fd) {
      return Response.json({ pesan: "Format formulir tidak valid." }, { status: 400 });
    }

    const rawFile = fd.get("berkas") ?? fd.get("file");
    const berkasBaru = rawFile instanceof File ? rawFile : null;

    const metaInput: Record<string, unknown> = {};
    for (const [k, alias] of [
      ["matkul", "matkul"],
      ["judul", "judul"],
      ["deskripsi", "deskripsi"],
      ["tahunAjaran", "tahunAjaran"],
      ["tahunAjaran", "tahun_ajaran"],
      ["pertemuan", "pertemuan"],
      ["tag", "tag"],
      ["isi", "isi"],
    ] as const) {
      if (fd.has(alias) && metaInput[k] === undefined) {
        metaInput[k] = fd.get(alias);
      }
    }

    const adaMeta = Object.keys(metaInput).length > 0;
    if (!adaMeta && !berkasBaru) {
      return Response.json(
        { pesan: PESAN_ISIAN, galat: { _: "Tidak ada perubahan yang dikirim." } },
        { status: 400 },
      );
    }

    let metaValid: Partial<{
      matkul: string;
      judul: string;
      deskripsi: string;
      tahunAjaran: string;
      pertemuan: number;
      isi: string;
      tag: string[];
    }> = {};

    if (adaMeta) {
      const cek = periksa(SKEMA.editCatatan, metaInput, true);
      if (!cek.ok) {
        return Response.json({ pesan: PESAN_ISIAN, galat: cek.galat }, { status: 400 });
      }
      metaValid = cek.data;
    }

    // AB-01: berkas pengganti butuh pernyataan yang sama dengan unggahan baru
    if (berkasBaru) {
      const cek = periksa(
        { pernyataanKaryaSendiri: SKEMA.catatanBerkas.pernyataanKaryaSendiri },
        { pernyataanKaryaSendiri: fd.get("pernyataanKaryaSendiri") ?? fd.get("pernyataan_karya_sendiri") },
      );
      if (!cek.ok) {
        return Response.json({ pesan: PESAN_ISIAN, galat: cek.galat }, { status: 400 });
      }
    }

    if (metaValid.matkul && metaValid.matkul !== ada.matkul) await pastikanMatkulAktif(conn, metaValid.matkul);

    const pembaruan: Partial<typeof c.$inferInsert> = {
      diperbarui: new Date(),
    };
    if (metaValid.matkul !== undefined) pembaruan.matkul = metaValid.matkul;
    if (metaValid.judul !== undefined) pembaruan.judul = metaValid.judul;
    if (metaValid.deskripsi !== undefined) {
      pembaruan.deskripsi = metaValid.deskripsi;
      if (!ada.isi.length) pembaruan.ringkasan = (metaValid.deskripsi || metaValid.judul || ada.judul).slice(0, 160);
    }
    if (metaValid.tahunAjaran !== undefined) pembaruan.tahunAjaran = metaValid.tahunAjaran;
    if (metaValid.pertemuan !== undefined) pembaruan.pertemuan = metaValid.pertemuan;
    if (metaValid.tag !== undefined) pembaruan.tag = metaValid.tag;
    if (berkasBaru || metaValid.isi !== undefined) pembaruan.status = statusSetelahDiganti(ada.status);
    if (metaValid.isi !== undefined) {
      const paragraf = metaValid.isi.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
      pembaruan.isi = paragraf.map((teks) => ({ t: "p" as const, teks }));
      pembaruan.ringkasan = (paragraf[0] ?? metaValid.judul ?? ada.judul).slice(0, 160);
    }

    let kunciBaru: string | null = null;
    let terkompresi = false;

    if (berkasBaru) {
      const proses = await validasiDanProsesBerkas(berkasBaru);
      if (!proses.ok) {
        return Response.json(
          { pesan: proses.pesan, galat: { berkas: proses.pesan } },
          { status: proses.status ?? 400 },
        );
      }
      kunciBaru = buatKunciBerkas(id, proses.tipe);
      await simpanBerkas(kunciBaru, proses.buffer);
      pembaruan.pathBerkas = kunciBaru;
      pembaruan.pernyataanKaryaSendiri = true;
      pembaruan.namaBerkasAsli = proses.namaAsli;
      pembaruan.tipeBerkas = proses.tipe;
      pembaruan.ukuranByte = proses.ukuranByte;
      terkompresi = proses.terkompresi;
    }

    try {
      const [row] = await conn
        .update(c)
        .set(pembaruan)
        .where(and(eq(c.id, id), eq(c.status, ada.status)))
        .returning({
          id: c.id,
          judul: c.judul,
          deskripsi: c.deskripsi,
          tahunAjaran: c.tahunAjaran,
          matkul: c.matkul,
          pertemuan: c.pertemuan,
          tag: c.tag,
          status: c.status,
          tipeBerkas: c.tipeBerkas,
          ukuranByte: c.ukuranByte,
          namaBerkasAsli: c.namaBerkasAsli,
          diperbarui: c.diperbarui,
        });
      if (!row) throw statusBerubah();

      if (kunciBaru && ada.pathBerkas && ada.pathBerkas !== kunciBaru) {
        await hapusBerkas(ada.pathBerkas).catch(() => {});
      }

      return Response.json({
        ...row,
        terkompresi,
        berkasUrl: row.tipeBerkas ? `/api/catatan/${row.id}/berkas` : null,
      });
    } catch (e) {
      if (kunciBaru) await hapusBerkas(kunciBaru).catch(() => {});
      throw e;
    }
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ pesan: PESAN_ISIAN, galat: { _: "Body harus objek JSON." } }, { status: 400 });
  }

  const obj = body as Record<string, unknown>;

  const inputNormal = { ...obj };
  if ("tahun_ajaran" in inputNormal && inputNormal.tahunAjaran === undefined) {
    inputNormal.tahunAjaran = inputNormal.tahun_ajaran;
  }

  const cek = periksa(SKEMA.editCatatan, inputNormal, true);
  if (!cek.ok) {
    return Response.json({ pesan: PESAN_ISIAN, galat: cek.galat }, { status: 400 });
  }

  const d = cek.data;
  if (d.matkul && d.matkul !== ada.matkul) await pastikanMatkulAktif(conn, d.matkul);

  const pembaruan: Partial<typeof c.$inferInsert> = { diperbarui: new Date() };
  if (d.matkul !== undefined) pembaruan.matkul = d.matkul;
  if (d.judul !== undefined) pembaruan.judul = d.judul;
  if (d.deskripsi !== undefined) {
    pembaruan.deskripsi = d.deskripsi;
    if (!ada.isi.length) pembaruan.ringkasan = (d.deskripsi || d.judul || ada.judul).slice(0, 160);
  }
  if (d.tahunAjaran !== undefined) pembaruan.tahunAjaran = d.tahunAjaran;
  if (d.pertemuan !== undefined) pembaruan.pertemuan = d.pertemuan;
  if (d.tag !== undefined) pembaruan.tag = d.tag;
  if (d.isi !== undefined) {
    pembaruan.status = statusSetelahDiganti(ada.status);
    const paragraf = d.isi.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
    pembaruan.isi = paragraf.map((teks) => ({ t: "p" as const, teks }));
    pembaruan.ringkasan = (paragraf[0] ?? d.judul ?? ada.judul).slice(0, 160);
  }

  const [row] = await conn
    .update(c)
    .set(pembaruan)
    .where(and(eq(c.id, id), eq(c.status, ada.status)))
    .returning({
      id: c.id,
      judul: c.judul,
      deskripsi: c.deskripsi,
      tahunAjaran: c.tahunAjaran,
      matkul: c.matkul,
      pertemuan: c.pertemuan,
      tag: c.tag,
      status: c.status,
      tipeBerkas: c.tipeBerkas,
      ukuranByte: c.ukuranByte,
      namaBerkasAsli: c.namaBerkasAsli,
      diperbarui: c.diperbarui,
    });
  if (!row) throw statusBerubah();
  return Response.json(row);
}

/** AB-02 dan SKPL 8.1: yang disembunyikan tidak bisa lolos dari tinjauan admin dengan mengganti isinya. */
function statusSetelahDiganti(status: (typeof STATUS_CATATAN)[number]) {
  if (status === "Disembunyikan") {
    throw new GalatAturan(409, "Catatan ini sedang disembunyikan admin, jadi berkas dan isinya belum bisa diganti.");
  }
  return "Menunggu" as const;
}

// status dicek lagi di UPDATE: admin bisa memutuskan saat berkas masih diproses
const statusBerubah = () => new GalatAturan(409, "Status catatan baru saja berubah. Muat ulang lalu coba lagi.");

/** Penulis menghapus catatannya sendiri. Admin memakai /api/catatan/[id]/moderasi karena wajib beralasan. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const tolak = tolakLintasSitus(req);
  if (tolak) return tolak;
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  after(emailkanNotifikasi);
  after(() => bersihkanBerkasTerhapus());
  return balas(async () => {
    await hapusSendiri(u.id, (await ctx.params).id);
    return new Response(null, { status: 204 });
  });
}

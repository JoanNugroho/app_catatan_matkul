import { eq } from "drizzle-orm";
import { tidakAda } from "@/lib/api";
import { penggunaSaatIni, wajibLogin } from "@/lib/auth";
import { buatKunciBerkas, hapusBerkas, simpanBerkas, validasiDanProsesBerkas } from "@/lib/berkas";
import { db, schema } from "@/lib/db";
import { periksa, SKEMA } from "@/lib/validasi";

const { catatan: c, mataKuliah: m } = schema;

/** Isi lengkap. Yang belum terverifikasi hanya untuk admin dan penulisnya. */
export async function GET(_req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const [row] = await (await db()).select().from(c).where(eq(c.id, (await ctx.params).id));
  if (!row) return tidakAda();
  if (row.status !== "Terverifikasi") {
    const u = await penggunaSaatIni();
    if (u?.peran !== "admin" && u?.id !== row.penulis) return tidakAda();
  }
  return Response.json(row);
}

/**
 * - Moderasi admin (JSON `{ status }`): ubah status catatan.
 * - Edit catatan milik sendiri (SKPL-F-07): ubah metadata (JSON / multipart) dan/atau ganti berkas (multipart).
 *   Mengganti berkas mengembalikan status menjadi "Ditinjau" (AB-02).
 */
export async function PATCH(req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;

  const id = (await ctx.params).id;
  const conn = await db();
  const [ada] = await conn.select().from(c).where(eq(c.id, id));
  if (!ada) return tidakAda();

  const tipeKonten = req.headers.get("content-type") ?? "";

  if (tipeKonten.includes("multipart/form-data")) {
    if (u.peran !== "admin" && ada.penulis !== u.id) {
      return Response.json({ pesan: "Bukan catatanmu." }, { status: 403 });
    }
    const fd = await req.formData().catch(() => null);
    if (!fd) {
      return Response.json({ pesan: "Format formulir tidak valid." }, { status: 400 });
    }

    const rawFile = fd.get("berkas") ?? fd.get("file");
    const berkasBaru = rawFile instanceof File && rawFile.size > 0 ? rawFile : null;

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
        { pesan: "Data tidak valid.", galat: { _: "Tidak ada perubahan yang dikirim." } },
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
        return Response.json({ pesan: "Data tidak valid.", galat: cek.galat }, { status: 400 });
      }
      metaValid = cek.data;
    }

    if (metaValid.matkul) {
      const [adaMatkul] = await conn
        .select({ slug: m.slug })
        .from(m)
        .where(eq(m.slug, metaValid.matkul));
      if (!adaMatkul) {
        return Response.json(
          { pesan: "Data tidak valid.", galat: { matkul: "Mata kuliah tidak ditemukan." } },
          { status: 400 },
        );
      }
    }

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
      pembaruan.namaBerkasAsli = proses.namaAsli;
      pembaruan.tipeBerkas = proses.tipe;
      pembaruan.ukuranByte = proses.ukuranByte;
      // AB-02: mengganti berkas wajib melewati moderasi ulang
      pembaruan.status = "Ditinjau";
      terkompresi = proses.terkompresi;
    }

    try {
      const [row] = await conn
        .update(c)
        .set(pembaruan)
        .where(eq(c.id, id))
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
    return Response.json({ pesan: "Data tidak valid.", galat: { _: "Body harus objek JSON." } }, { status: 400 });
  }

  const obj = body as Record<string, unknown>;
  const kunciBody = Object.keys(obj);

  // Jalur moderasi admin: hanya mengubah status
  if (kunciBody.length === 1 && "status" in obj) {
    if (u.peran !== "admin") {
      return Response.json({ pesan: "Khusus admin." }, { status: 403 });
    }
    const cek = periksa(SKEMA.moderasiCatatan, obj);
    if (!cek.ok) {
      return Response.json({ pesan: "Data tidak valid.", galat: cek.galat }, { status: 400 });
    }
    const [row] = await conn
      .update(c)
      .set({ status: cek.data.status, diperbarui: new Date() })
      .where(eq(c.id, id))
      .returning({ id: c.id, status: c.status });
    return row ? Response.json(row) : tidakAda();
  }

  // Jalur edit metadata milik sendiri (SKPL-F-07)
  if (u.peran !== "admin" && ada.penulis !== u.id) {
    return Response.json({ pesan: "Bukan catatanmu." }, { status: 403 });
  }

  const inputNormal = { ...obj };
  if ("tahun_ajaran" in inputNormal && inputNormal.tahunAjaran === undefined) {
    inputNormal.tahunAjaran = inputNormal.tahun_ajaran;
  }

  const cek = periksa(SKEMA.editCatatan, inputNormal, true);
  if (!cek.ok) {
    return Response.json({ pesan: "Data tidak valid.", galat: cek.galat }, { status: 400 });
  }

  const d = cek.data;
  if (d.matkul) {
    const [adaMatkul] = await conn.select({ slug: m.slug }).from(m).where(eq(m.slug, d.matkul));
    if (!adaMatkul) {
      return Response.json(
        { pesan: "Data tidak valid.", galat: { matkul: "Mata kuliah tidak ditemukan." } },
        { status: 400 },
      );
    }
  }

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
    const paragraf = d.isi.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
    pembaruan.isi = paragraf.map((teks) => ({ t: "p" as const, teks }));
    pembaruan.ringkasan = (paragraf[0] ?? d.judul ?? ada.judul).slice(0, 160);
  }

  const [row] = await conn
    .update(c)
    .set(pembaruan)
    .where(eq(c.id, id))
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
  return row ? Response.json(row) : tidakAda();
}

/** Admin atau penulisnya sendiri. Laporan dan rating terkait ikut terhapus (cascade), berkas ikut dibersihkan. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/catatan/[id]">) {
  const u = await wajibLogin();
  if (u instanceof Response) return u;
  const conn = await db();
  const id = (await ctx.params).id;
  const [row] = await conn
    .select({ penulis: c.penulis, pathBerkas: c.pathBerkas })
    .from(c)
    .where(eq(c.id, id));
  if (!row) return tidakAda();
  if (u.peran !== "admin" && row.penulis !== u.id) {
    return Response.json({ pesan: "Bukan catatanmu." }, { status: 403 });
  }
  await conn.delete(c).where(eq(c.id, id));
  await hapusBerkas(row.pathBerkas).catch(() => {});
  return new Response(null, { status: 204 });
}

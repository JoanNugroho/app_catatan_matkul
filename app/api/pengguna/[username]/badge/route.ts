import { eq } from "drizzle-orm";
import { tidakAda } from "@/lib/api";
import {
  DAFTAR_BADGE,
  daftarBadgePengguna,
  evaluasiBadgePengguna,
} from "@/lib/badge";
import { db, schema } from "@/lib/db";

const p = schema.pengguna;

/**
 * Badge dan progres pencapaian milik kontributor tertentu (SKPL-F-22, AB-13).
 * Email tidak pernah dikembalikan (SKPL-NF-15).
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/pengguna/[username]/badge">) {
  const { username } = await ctx.params;
  const conn = await db();

  const [user] = await conn
    .select({
      id: p.id,
      username: p.username,
      nama: p.nama,
      prodi: p.prodi,
      angkatan: p.angkatan,
      warna: p.warna,
    })
    .from(p)
    .where(eq(p.username, username.toLowerCase()));

  if (!user) return tidakAda();

  const { capaian } = await evaluasiBadgePengguna(conn, user.id);
  const dimiliki = await daftarBadgePengguna(conn, user.id);
  const petaDimiliki = new Map(dimiliki.map((d) => [d.kode, d.diberikanPada]));

  const progres = DAFTAR_BADGE.map((def) => {
    const saatIni =
      def.metrik === "catatan"
        ? capaian.catatanDisetujui
        : def.metrik === "rating"
          ? capaian.ratingDiterima
          : capaian.unduhanDiterima;
    return {
      kode: def.kode,
      nama: def.nama,
      deskripsi: def.deskripsi,
      syarat: def.syarat,
      saatIni,
      target: def.target,
      persen: Math.min(100, Math.round((saatIni / def.target) * 100)),
      tercapai: petaDimiliki.has(def.kode),
      diberikanPada: petaDimiliki.get(def.kode) ?? null,
    };
  });

  const { id: _id, ...profilPublik } = user;
  void _id;

  return Response.json({
    pengguna: profilPublik,
    capaian,
    badge: dimiliki,
    progres,
  });
}

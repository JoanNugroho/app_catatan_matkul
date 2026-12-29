import { and, count, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { Db } from "./db";
import * as schema from "./db/schema";
import { urlFoto } from "./format";

const { badge: b, catatan: c, pengguna: p, penggunaBadge: pb, rating: r, riwayatUnduhan: ru } = schema;

/** Bobot skor leaderboard bulanan: catatan disetujui + rating bermanfaat diterima + unduhan. */
export const BOBOT_LEADERBOARD = {
  catatan: 10,
  rating: 2,
  unduhan: 1,
} as const;

export function hitungSkorLeaderboard(jumlahCatatan: number, jumlahRating: number, jumlahUnduhan: number) {
  return (
    jumlahCatatan * BOBOT_LEADERBOARD.catatan +
    jumlahRating * BOBOT_LEADERBOARD.rating +
    jumlahUnduhan * BOBOT_LEADERBOARD.unduhan
  );
}

/**
 * Parse `bulan` (YYYY-MM) menjadi rentang tanggal WIB (+07:00).
 * Jika kosong, gunakan bulan berjalan di zona waktu Asia/Jakarta.
 */
export function rentangBulan(bulan?: string | null, sekarang = new Date()) {
  let target = bulan?.trim() ?? "";
  if (!target) {
    // Geser ke WIB (+07:00) agar batas pergantian bulan sesuai waktu Indonesia
    const wib = new Date(sekarang.getTime() + 7 * 60 * 60 * 1000);
    const y = wib.getUTCFullYear();
    const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
    target = `${y}-${m}`;
  }

  const cocok = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(target);
  if (!cocok) return null;

  const tahun = Number(cocok[1]);
  const bln = Number(cocok[2]);
  if (tahun < 2000 || tahun > 2100) return null;

  const mulai = new Date(`${cocok[1]}-${cocok[2]}-01T00:00:00+07:00`);
  const nextTahun = bln === 12 ? tahun + 1 : tahun;
  const nextBln = bln === 12 ? 1 : bln + 1;
  const selesai = new Date(
    `${nextTahun}-${String(nextBln).padStart(2, "0")}-01T00:00:00+07:00`,
  );

  return { bulan: `${cocok[1]}-${cocok[2]}`, mulai, selesai };
}

/** Bulan `n` bulan setelah (atau sebelum, kalau negatif) `bulan`, keduanya YYYY-MM. */
export function geserBulan(bulan: string, n: number) {
  const [tahun, bln] = bulan.split("-").map(Number);
  return new Date(Date.UTC(tahun, bln - 1 + n)).toISOString().slice(0, 7);
}

/** "2026-12" jadi "Desember 2026". */
export const namaBulan = (bulan: string) =>
  new Date(`${bulan}-01T00:00:00Z`).toLocaleDateString("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Peringkat 10 besar kontributor per bulan (atau sepanjang waktu) dari database (SKPL-F-23, AB-13).
 * Hanya menghitung catatan berstatus Disetujui dan tidak pernah mengekspos email (NF-15).
 */
export async function ambilLeaderboard(
  conn: Db,
  opsi: { bulan?: string | null; semuaWaktu?: boolean; batas?: number } = {},
) {
  const batas = Math.min(50, Math.max(1, opsi.batas ?? 10));
  const rentang = opsi.semuaWaktu ? null : rentangBulan(opsi.bulan);
  if (!opsi.semuaWaktu && !rentang) {
    return { ok: false as const, pesan: "Format bulan harus YYYY-MM, misalnya 2026-12." };
  }

  const catatanRows = await conn
    .select({
      penggunaId: c.penulis,
      jumlahCatatan: count(c.id),
      unduhanCatatan: sql<number>`coalesce(sum(${c.jumlahUnduhan}), 0)::int`,
    })
    .from(c)
    .where(
      rentang
        ? and(eq(c.status, "Disetujui"), gte(c.dibuat, rentang.mulai), lt(c.dibuat, rentang.selesai))
        : eq(c.status, "Disetujui"),
    )
    .groupBy(c.penulis);

  const ratingRows = await conn
    .select({
      penggunaId: c.penulis,
      jumlahRating: count(r.pengguna),
    })
    .from(r)
    .innerJoin(c, eq(c.id, r.catatan))
    .where(
      rentang
        ? and(eq(c.status, "Disetujui"), gte(r.dibuat, rentang.mulai), lt(r.dibuat, rentang.selesai))
        : eq(c.status, "Disetujui"),
    )
    .groupBy(c.penulis);

  const unduhanRows = rentang
    ? await conn
        .select({
          penggunaId: c.penulis,
          jumlahUnduhan: count(ru.id),
        })
        .from(ru)
        .innerJoin(c, eq(c.id, ru.catatan))
        .where(
          and(eq(c.status, "Disetujui"), gte(ru.dibuat, rentang.mulai), lt(ru.dibuat, rentang.selesai)),
        )
        .groupBy(c.penulis)
    : [];

  const peta = new Map<
    number,
    { jumlahCatatan: number; jumlahRating: number; jumlahUnduhan: number }
  >();

  const ambil = (id: number) => {
    let entry = peta.get(id);
    if (!entry) {
      entry = { jumlahCatatan: 0, jumlahRating: 0, jumlahUnduhan: 0 };
      peta.set(id, entry);
    }
    return entry;
  };

  for (const row of catatanRows) {
    const e = ambil(row.penggunaId);
    e.jumlahCatatan = row.jumlahCatatan;
    if (!rentang) e.jumlahUnduhan = row.unduhanCatatan;
  }
  for (const row of ratingRows) {
    ambil(row.penggunaId).jumlahRating = row.jumlahRating;
  }
  for (const row of unduhanRows) {
    ambil(row.penggunaId).jumlahUnduhan = row.jumlahUnduhan;
  }

  const kandidat = [...peta.entries()]
    .map(([penggunaId, stat]) => ({
      penggunaId,
      ...stat,
      skor: hitungSkorLeaderboard(stat.jumlahCatatan, stat.jumlahRating, stat.jumlahUnduhan),
    }))
    .filter((k) => k.jumlahCatatan > 0 || k.jumlahRating > 0)
    .sort(
      (a, b2) =>
        b2.skor - a.skor ||
        b2.jumlahCatatan - a.jumlahCatatan ||
        b2.jumlahRating - a.jumlahRating ||
        b2.jumlahUnduhan - a.jumlahUnduhan,
    )
    .slice(0, batas);

  if (!kandidat.length) {
    return {
      ok: true as const,
      data: {
        periode: rentang ? "bulanan" : "semua",
        bulan: rentang?.bulan ?? null,
        bobot: BOBOT_LEADERBOARD,
        peringkat: [],
      },
    };
  }

  const ids = kandidat.map((k) => k.penggunaId);
  const profilRows = await conn
    .select({
      id: p.id,
      username: p.username,
      nama: p.nama,
      prodi: p.prodi,
      angkatan: p.angkatan,
      warna: p.warna,
      fotoDiubah: p.fotoDiubah,
    })
    .from(p)
    .where(inArray(p.id, ids));

  const badgeRows = await conn
    .select({
      pengguna: pb.pengguna,
      kode: b.kode,
      nama: b.nama,
    })
    .from(pb)
    .innerJoin(b, eq(b.id, pb.badge))
    .where(inArray(pb.pengguna, ids));

  const profilMap = new Map(profilRows.map((u) => [u.id, u]));
  const badgeMap = new Map<number, { kode: string; nama: string }[]>();
  for (const row of badgeRows) {
    const arr = badgeMap.get(row.pengguna) ?? [];
    arr.push({ kode: row.kode, nama: row.nama });
    badgeMap.set(row.pengguna, arr);
  }

  const peringkat = kandidat
    .map((k, idx) => {
      const profil = profilMap.get(k.penggunaId);
      if (!profil) return null;
      return {
        posisi: idx + 1,
        username: profil.username,
        nama: profil.nama,
        prodi: profil.prodi,
        angkatan: profil.angkatan,
        warna: profil.warna,
        foto: urlFoto(profil.username, profil.fotoDiubah),
        jumlahCatatan: k.jumlahCatatan,
        jumlahRating: k.jumlahRating,
        jumlahUnduhan: k.jumlahUnduhan,
        skor: k.skor,
        badge: badgeMap.get(k.penggunaId) ?? [],
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return {
    ok: true as const,
    data: {
      periode: rentang ? "bulanan" : "semua",
      bulan: rentang?.bulan ?? null,
      bobot: BOBOT_LEADERBOARD,
      peringkat,
    },
  };
}

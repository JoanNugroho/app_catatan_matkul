import assert from "node:assert/strict";
import { test } from "node:test";
import { siapkanDb } from "./uji/db.mjs";

const u = await siapkanDb();
const { ambilLeaderboard, geserBulan, namaBulan, rentangBulan } = await import("./leaderboard.ts");

test("pindah bulan melewati pergantian tahun, dan namanya berbahasa Indonesia", () => {
  assert.equal(geserBulan("2026-12", 1), "2027-01");
  assert.equal(geserBulan("2026-01", -1), "2025-12");
  assert.equal(namaBulan("2026-08"), "Agustus 2026");
});

test("leaderboard hanya menghitung catatan Disetujui di bulan itu, tanpa email (SKPL-F-23, AB-13, NF-15)", async () => {
  await u.catat({ status: "Disetujui" });
  await u.catat({ status: "Menunggu" });
  await u.catat({ status: "Ditolak" });
  const kini = rentangBulan().bulan;
  const { data } = await ambilLeaderboard(u.db, { bulan: kini });
  assert.deepEqual(data.peringkat.map((x) => [x.posisi, x.username, x.jumlahCatatan]), [[1, "mhs1", 1]]);
  assert.equal(JSON.stringify(data).includes("@"), false);
  const lalu = await ambilLeaderboard(u.db, { bulan: geserBulan(kini, -1) });
  assert.deepEqual(lalu.data.peringkat, []);
});

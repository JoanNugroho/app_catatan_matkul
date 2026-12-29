import { test } from "node:test";
import assert from "node:assert/strict";
import { siapkanDb } from "./uji/db.mjs";

const { db, schema, catat } = await siapkanDb();
const { ambilStatistikAdmin } = await import("./statistik.ts");

test("periode mulai pukul 00.00 WIB, sehingga angka utama sama dengan jumlah batang harian (F-24)", async () => {
  // 29 Des 10.00 WIB; 30 hari kalender terakhir dimulai 30 Nov 00.00 WIB
  const sekarang = new Date("2026-12-29T03:00:00Z");
  const batas = new Date("2026-11-30T00:00:00+07:00");
  const sebelum = new Date(batas.getTime() - 1000);
  const lama = new Date("2026-01-01T00:00:00Z");
  await db.update(schema.pengguna).set({ dibuat: lama });
  await db.insert(schema.pengguna).values(
    [sebelum, batas].map((dibuat, i) => ({ username: `batas${i}`, email: `batas${i}@uji.id`, nama: "Batas", sandiHash: "", dibuat })),
  );
  const cid = await catat({ dibuat: sebelum });
  await catat({ dibuat: batas });
  await db.insert(schema.riwayatUnduhan).values([sebelum, batas].map((dibuat) => ({ catatan: cid, dibuat })));

  const s = await ambilStatistikAdmin(db, 30, sekarang);
  assert.equal(s.periode.sejak, batas.toISOString());
  assert.equal(s.trenHarian.length, 30);
  assert.equal(s.trenHarian[0].tanggal, "2026-11-30");
  const jumlah = (k) => s.trenHarian.reduce((a, h) => a + h[k], 0);
  assert.deepEqual([s.pengguna.baruDalamPeriode, jumlah("penggunaBaru")], [1, 1]);
  assert.deepEqual([s.catatanPerStatus.dalamPeriode.semua, jumlah("catatanBaru")], [1, 1]);
  assert.deepEqual([s.unduhan.dalamPeriode, jumlah("unduhan")], [1, 1]);
});

import { before, test } from "node:test";
import assert from "node:assert/strict";
import { eq } from "drizzle-orm";
import { siapkanDb } from "./uji/db.mjs";

const { masukAkun } = await import("./akun.ts");
const { buatAdminContoh, pakaiAdminContoh } = await import("./admin-contoh.ts");
let u, p;
before(async () => {
  u = await siapkanDb();
  p = u.schema.pengguna;
});

test("akun admin contoh hanya untuk npm run dev dengan database lokal", () => {
  assert.equal(pakaiAdminContoh({ NODE_ENV: "development" }), true);
  assert.equal(pakaiAdminContoh({ NODE_ENV: "development", DATABASE_URL: "" }), true);
  assert.equal(pakaiAdminContoh({ NODE_ENV: "production" }), false);
  assert.equal(pakaiAdminContoh({}), false);
  assert.equal(pakaiAdminContoh({ NODE_ENV: "development", DATABASE_URL: "postgres://x" }), false);
  assert.equal(pakaiAdminContoh({ NODE_ENV: "development", VERCEL: "1" }), false);
});

test("database yang sudah terisi mendapat akunnya, dan akunnya bisa masuk sebagai admin", async () => {
  await buatAdminContoh(u.db);
  const akun = await masukAkun("camat@example.com", "123");
  assert.equal(akun.nama, "Admin Camat");
  assert.equal(akun.peran, "admin");
});

test("dijalankan lagi: tidak menggandakan dan tidak mengembalikan yang sudah diubah", async () => {
  await u.db.update(p).set({ peran: "mahasiswa", sandiHash: "" }).where(eq(p.email, "camat@example.com"));
  await buatAdminContoh(u.db);
  const baris = await u.db.select().from(p).where(eq(p.email, "camat@example.com"));
  assert.equal(baris.length, 1);
  assert.equal(baris[0].peran, "mahasiswa");
  assert.equal(baris[0].sandiHash, "");
});

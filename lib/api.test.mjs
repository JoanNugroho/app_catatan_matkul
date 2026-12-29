import { test } from "node:test";
import assert from "node:assert/strict";
import "./uji/db.mjs";

const { tolakLintasSitus, bacaBody, bacaBodyParsial } = await import("./api.ts");
const { SKEMA } = await import("./validasi.ts");

const req = (headers = {}, body) => new Request("http://situs.id/api/x", { method: "POST", headers: { host: "situs.id", ...headers }, body });
const status = (headers) => tolakLintasSitus(req(headers))?.status ?? "lolos";

test("Sec-Fetch-Site: hanya same-origin dan none yang diterima (NF-13)", () => {
  for (const s of ["same-origin", "none"]) assert.equal(status({ "sec-fetch-site": s }), "lolos", s);
  for (const s of ["cross-site", "same-site", "aneh"]) assert.equal(status({ "sec-fetch-site": s }), 403, s);
  // peramban yang menentukan: Origin yang cocok tidak menolong permintaan lintas situs
  assert.equal(status({ "sec-fetch-site": "cross-site", origin: "http://situs.id" }), 403);
});

test("tanpa Sec-Fetch-Site: host Origin harus sama dengan X-Forwarded-Host atau Host", () => {
  assert.equal(status({ origin: "http://situs.id" }), "lolos");
  assert.equal(status({ origin: "https://camat.id", "x-forwarded-host": "camat.id" }), "lolos");
  for (const origin of ["http://jahat.id", "http://situs.id.jahat.id", "http://situs.id:8080", "null"]) assert.equal(status({ origin }), 403, origin);
  assert.equal(status({ origin: "http://situs.id", "x-forwarded-host": "camat.id" }), 403);
});

test("tanpa keduanya (bukan peramban) diterima", () => assert.equal(status({}), "lolos"));

test("pesan 403 menyebut cara memperbaikinya", async () => {
  assert.match((await tolakLintasSitus(req({ "sec-fetch-site": "cross-site" })).json()).pesan, /situs lain.*ulangi/i);
});

test("bacaBody dan bacaBodyParsial menolak lintas situs sebelum membaca body", async () => {
  const isi = JSON.stringify({ email: "a@b.id", password: "rahasia1" });
  for (const baca of [bacaBody, bacaBodyParsial]) {
    const r = req({ "sec-fetch-site": "cross-site" }, isi);
    assert.equal((await baca(r, SKEMA.masuk)).status, 403);
    assert.equal(r.bodyUsed, false);
    assert.equal((await baca(req({}, isi), SKEMA.masuk)).email, "a@b.id");
  }
});

test("pesan umum isian yang salah", async () => {
  const r = await bacaBody(req({}, "{}"), SKEMA.masuk);
  assert.equal(r.status, 400);
  assert.equal((await r.json()).pesan, "Periksa lagi isian yang belum benar.");
});

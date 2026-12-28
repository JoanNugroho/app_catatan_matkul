import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { BlokIsi, IkonMatkul } from "../data";
import type { Warna } from "../warna";
import { KATEGORI_LAPORAN, PERAN, STATUS_CATATAN, STATUS_LAPORAN, TIPE_BERKAS } from "../validasi";

export const peran = pgEnum("peran", PERAN);
export const statusCatatan = pgEnum("status_catatan", STATUS_CATATAN);
export const kategoriLaporan = pgEnum("kategori_laporan", KATEGORI_LAPORAN);
export const statusLaporan = pgEnum("status_laporan", STATUS_LAPORAN);
export const tipeBerkas = pgEnum("tipe_berkas", TIPE_BERKAS);

export const semester = pgTable("semester", {
  nomor: integer().primaryKey(),
  nama: text().notNull(),
});

export const mataKuliah = pgTable("mata_kuliah", {
  slug: text().primaryKey(),
  kode: text().notNull().unique(),
  nama: text().notNull(),
  // restrict: semester yang masih dipakai tidak boleh dihapus
  semester: integer().notNull().references(() => semester.nomor, { onDelete: "restrict" }),
  sks: integer().notNull(),
  dosen: text().notNull(),
  prodi: text().notNull(),
  deskripsi: text().notNull(),
  warna: text().$type<Warna>().notNull(),
  ikon: text().$type<IkonMatkul>().notNull(),
});

export const pengguna = pgTable("pengguna", {
  id: serial().primaryKey(),
  username: text().notNull().unique(),
  email: text().notNull().unique(),
  nama: text().notNull(),
  sandiHash: text("sandi_hash").notNull(),
  peran: peran().notNull().default("mahasiswa"),
  prodi: text().notNull().default(""),
  angkatan: integer(),
  kampus: text().notNull().default(""),
  bio: text().notNull().default(""),
  warna: text().$type<Warna>().notNull().default("blue"),
  dibuat: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const sesi = pgTable("sesi", {
  tokenHash: text("token_hash").primaryKey(),
  pengguna: integer().notNull().references(() => pengguna.id, { onDelete: "cascade" }),
  kedaluwarsa: timestamp({ withTimezone: true }).notNull(),
});

export const catatan = pgTable(
  "catatan",
  {
    id: text().primaryKey(),
    judul: text().notNull(),
    ringkasan: text().notNull(),
    deskripsi: text().notNull().default(""),
    tahunAjaran: text("tahun_ajaran").notNull().default(""),
    // restrict: mata kuliah yang masih punya catatan tidak boleh dihapus
    matkul: text().notNull().references(() => mataKuliah.slug, { onDelete: "restrict" }),
    penulis: integer().notNull().references(() => pengguna.id, { onDelete: "cascade" }),
    pertemuan: integer().notNull(),
    tag: text().array().notNull().default([]),
    status: statusCatatan().notNull().default("Ditinjau"),
    pathBerkas: text("path_berkas"),
    namaBerkasAsli: text("nama_berkas_asli"),
    tipeBerkas: tipeBerkas("tipe_berkas"),
    ukuranByte: integer("ukuran_byte"),
    jumlahUnduhan: integer("jumlah_unduhan").notNull().default(0),
    pernyataanKaryaSendiri: boolean("pernyataan_karya_sendiri").notNull().default(false),
    dibaca: integer().notNull().default(0),
    disukai: integer().notNull().default(0),
    isi: jsonb().$type<BlokIsi[]>().notNull().default([]),
    dibuat: timestamp({ withTimezone: true }).notNull().defaultNow(),
    diperbarui: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("catatan_status_dibuat_idx").on(t.status, t.dibuat),
    index("catatan_matkul_status_idx").on(t.matkul, t.status),
    index("catatan_penulis_status_idx").on(t.penulis, t.status),
    index("catatan_tahun_ajaran_idx").on(t.tahunAjaran),
    index("catatan_tipe_berkas_idx").on(t.tipeBerkas),
  ],
);

export const rating = pgTable(
  "rating",
  {
    pengguna: integer().notNull().references(() => pengguna.id, { onDelete: "cascade" }),
    catatan: text().notNull().references(() => catatan.id, { onDelete: "cascade" }),
    dibuat: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.pengguna, t.catatan] }),
    index("rating_catatan_idx").on(t.catatan),
  ],
);

export const riwayatUnduhan = pgTable(
  "riwayat_unduhan",
  {
    id: serial().primaryKey(),
    catatan: text().notNull().references(() => catatan.id, { onDelete: "cascade" }),
    pengguna: integer().references(() => pengguna.id, { onDelete: "set null" }),
    dibuat: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("riwayat_unduhan_catatan_idx").on(t.catatan),
    index("riwayat_unduhan_dibuat_idx").on(t.dibuat),
  ],
);

export const badge = pgTable("badge", {
  id: serial().primaryKey(),
  kode: text().notNull().unique(),
  nama: text().notNull(),
  deskripsi: text().notNull(),
  syarat: text().notNull(),
});

export const penggunaBadge = pgTable(
  "pengguna_badge",
  {
    pengguna: integer().notNull().references(() => pengguna.id, { onDelete: "cascade" }),
    badge: integer().notNull().references(() => badge.id, { onDelete: "cascade" }),
    diberikanPada: timestamp("diberikan_pada", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.pengguna, t.badge] })],
);

export const laporan = pgTable("laporan", {
  id: serial().primaryKey(),
  catatan: text().notNull().references(() => catatan.id, { onDelete: "cascade" }),
  pelapor: integer().notNull().references(() => pengguna.id, { onDelete: "cascade" }),
  kategori: kategoriLaporan().notNull(),
  keterangan: text().notNull().default(""),
  status: statusLaporan().notNull().default("Terbuka"),
  dibuat: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

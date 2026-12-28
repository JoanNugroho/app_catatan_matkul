ALTER TABLE "laporan" ALTER COLUMN "kategori" SET DATA TYPE text;--> statement-breakpoint
-- petakan kategori lama ke kategori SKPL-F-15
UPDATE "laporan" SET
  "keterangan" = CASE WHEN "kategori" = 'spam' AND "keterangan" = '' THEN 'Spam / iklan' ELSE "keterangan" END,
  "kategori" = CASE "kategori" WHEN 'spam' THEN 'lainnya' WHEN 'plagiat' THEN 'hak_cipta' WHEN 'tidak-pantas' THEN 'tidak_pantas' WHEN 'salah-matkul' THEN 'salah_kategori' ELSE "kategori" END;--> statement-breakpoint
DROP TYPE "public"."kategori_laporan";--> statement-breakpoint
CREATE TYPE "public"."kategori_laporan" AS ENUM('hak_cipta', 'buatan_ai', 'tidak_pantas', 'salah_kategori', 'berkas_rusak', 'lainnya');--> statement-breakpoint
ALTER TABLE "laporan" ALTER COLUMN "kategori" SET DATA TYPE "public"."kategori_laporan" USING "kategori"::"public"."kategori_laporan";--> statement-breakpoint
ALTER TABLE "laporan" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "laporan" ALTER COLUMN "status" SET DEFAULT 'Terbuka'::text;--> statement-breakpoint
UPDATE "laporan" SET "status" = 'Ditindaklanjuti' WHERE "status" = 'Selesai';--> statement-breakpoint
DROP TYPE "public"."status_laporan";--> statement-breakpoint
CREATE TYPE "public"."status_laporan" AS ENUM('Terbuka', 'Ditindaklanjuti', 'Ditolak');--> statement-breakpoint
ALTER TABLE "laporan" ALTER COLUMN "status" SET DEFAULT 'Terbuka'::"public"."status_laporan";--> statement-breakpoint
ALTER TABLE "laporan" ALTER COLUMN "status" SET DATA TYPE "public"."status_laporan" USING "status"::"public"."status_laporan";--> statement-breakpoint
-- laporan ganda dari orang yang sama: sisakan yang terbaru (AB-08)
DELETE FROM "laporan" a USING "laporan" b WHERE a."catatan" = b."catatan" AND a."pelapor" = b."pelapor" AND a."id" < b."id";--> statement-breakpoint
ALTER TABLE "laporan" ADD CONSTRAINT "laporan_catatan_pelapor_unik" UNIQUE("catatan","pelapor");
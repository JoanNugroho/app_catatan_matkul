ALTER TABLE "catatan" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "catatan" ALTER COLUMN "status" SET DEFAULT 'Menunggu'::text;--> statement-breakpoint
-- petakan status lama ke status SKPL 8.1
UPDATE "catatan" SET "status" = CASE "status" WHEN 'Ditinjau' THEN 'Menunggu' WHEN 'Terverifikasi' THEN 'Disetujui' ELSE "status" END;--> statement-breakpoint
DROP TYPE "public"."status_catatan";--> statement-breakpoint
CREATE TYPE "public"."status_catatan" AS ENUM('Menunggu', 'Disetujui', 'Ditolak', 'Disembunyikan', 'Dihapus');--> statement-breakpoint
ALTER TABLE "catatan" ALTER COLUMN "status" SET DEFAULT 'Menunggu'::"public"."status_catatan";--> statement-breakpoint
ALTER TABLE "catatan" ALTER COLUMN "status" SET DATA TYPE "public"."status_catatan" USING "status"::"public"."status_catatan";
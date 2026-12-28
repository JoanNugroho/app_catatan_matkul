ALTER TABLE "pengguna" ADD COLUMN "gagal_masuk" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pengguna" ADD COLUMN "terkunci_sampai" timestamp with time zone;--> statement-breakpoint
-- sesi lama berumur 30 hari: potong ke batas baru 7 hari
UPDATE "sesi" SET "kedaluwarsa" = least("kedaluwarsa", now() + interval '7 days');

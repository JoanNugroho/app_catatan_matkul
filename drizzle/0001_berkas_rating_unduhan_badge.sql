CREATE TYPE "public"."tipe_berkas" AS ENUM('pdf', 'jpg', 'png');--> statement-breakpoint
CREATE TABLE "badge" (
	"id" serial PRIMARY KEY NOT NULL,
	"kode" text NOT NULL,
	"nama" text NOT NULL,
	"deskripsi" text NOT NULL,
	"syarat" text NOT NULL,
	CONSTRAINT "badge_kode_unique" UNIQUE("kode")
);
--> statement-breakpoint
CREATE TABLE "pengguna_badge" (
	"pengguna" integer NOT NULL,
	"badge" integer NOT NULL,
	"diberikan_pada" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pengguna_badge_pengguna_badge_pk" PRIMARY KEY("pengguna","badge")
);
--> statement-breakpoint
CREATE TABLE "rating" (
	"pengguna" integer NOT NULL,
	"catatan" text NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rating_pengguna_catatan_pk" PRIMARY KEY("pengguna","catatan")
);
--> statement-breakpoint
CREATE TABLE "riwayat_unduhan" (
	"id" serial PRIMARY KEY NOT NULL,
	"catatan" text NOT NULL,
	"pengguna" integer,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catatan" ALTER COLUMN "isi" SET DEFAULT '[]'::jsonb;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "deskripsi" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "tahun_ajaran" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "path_berkas" text;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "nama_berkas_asli" text;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "tipe_berkas" "tipe_berkas";--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "ukuran_byte" integer;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "jumlah_unduhan" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "pernyataan_karya_sendiri" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "catatan" ADD COLUMN "diperbarui" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "pengguna_badge" ADD CONSTRAINT "pengguna_badge_pengguna_pengguna_id_fk" FOREIGN KEY ("pengguna") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pengguna_badge" ADD CONSTRAINT "pengguna_badge_badge_badge_id_fk" FOREIGN KEY ("badge") REFERENCES "public"."badge"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_pengguna_pengguna_id_fk" FOREIGN KEY ("pengguna") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_catatan_catatan_id_fk" FOREIGN KEY ("catatan") REFERENCES "public"."catatan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riwayat_unduhan" ADD CONSTRAINT "riwayat_unduhan_catatan_catatan_id_fk" FOREIGN KEY ("catatan") REFERENCES "public"."catatan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riwayat_unduhan" ADD CONSTRAINT "riwayat_unduhan_pengguna_pengguna_id_fk" FOREIGN KEY ("pengguna") REFERENCES "public"."pengguna"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rating_catatan_idx" ON "rating" USING btree ("catatan");--> statement-breakpoint
CREATE INDEX "riwayat_unduhan_catatan_idx" ON "riwayat_unduhan" USING btree ("catatan");--> statement-breakpoint
CREATE INDEX "riwayat_unduhan_dibuat_idx" ON "riwayat_unduhan" USING btree ("dibuat");--> statement-breakpoint
CREATE INDEX "catatan_status_dibuat_idx" ON "catatan" USING btree ("status","dibuat");--> statement-breakpoint
CREATE INDEX "catatan_matkul_status_idx" ON "catatan" USING btree ("matkul","status");--> statement-breakpoint
CREATE INDEX "catatan_penulis_status_idx" ON "catatan" USING btree ("penulis","status");--> statement-breakpoint
CREATE INDEX "catatan_tahun_ajaran_idx" ON "catatan" USING btree ("tahun_ajaran");--> statement-breakpoint
CREATE INDEX "catatan_tipe_berkas_idx" ON "catatan" USING btree ("tipe_berkas");
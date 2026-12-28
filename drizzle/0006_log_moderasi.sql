CREATE TYPE "public"."aksi_moderasi" AS ENUM('setujui', 'tolak', 'sembunyikan', 'hapus', 'pulihkan');--> statement-breakpoint
CREATE TABLE "log_moderasi" (
	"id" serial PRIMARY KEY NOT NULL,
	"catatan" text NOT NULL,
	"admin" integer,
	"aksi" "aksi_moderasi" NOT NULL,
	"alasan" text DEFAULT '' NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "log_moderasi" ADD CONSTRAINT "log_moderasi_catatan_catatan_id_fk" FOREIGN KEY ("catatan") REFERENCES "public"."catatan"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "log_moderasi" ADD CONSTRAINT "log_moderasi_admin_pengguna_id_fk" FOREIGN KEY ("admin") REFERENCES "public"."pengguna"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "log_moderasi_catatan_idx" ON "log_moderasi" USING btree ("catatan");
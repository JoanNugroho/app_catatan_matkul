CREATE TABLE "notifikasi" (
	"id" serial PRIMARY KEY NOT NULL,
	"pengguna" integer NOT NULL,
	"jenis" text NOT NULL,
	"pesan" text NOT NULL,
	"catatan" text,
	"sudah_dibaca" boolean DEFAULT false NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_pengguna_pengguna_id_fk" FOREIGN KEY ("pengguna") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifikasi" ADD CONSTRAINT "notifikasi_catatan_catatan_id_fk" FOREIGN KEY ("catatan") REFERENCES "public"."catatan"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifikasi_pengguna_idx" ON "notifikasi" USING btree ("pengguna","id");
CREATE TABLE "foto_profil" (
	"pengguna" integer PRIMARY KEY NOT NULL,
	"tipe" text NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pengguna" ADD COLUMN "foto_diubah" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "foto_profil" ADD CONSTRAINT "foto_profil_pengguna_pengguna_id_fk" FOREIGN KEY ("pengguna") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;
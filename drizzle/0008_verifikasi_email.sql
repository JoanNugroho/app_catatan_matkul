CREATE TABLE "token_email" (
	"pengguna" integer NOT NULL,
	"jenis" text NOT NULL,
	"token_hash" text NOT NULL,
	"kedaluwarsa" timestamp with time zone NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "token_email_pengguna_jenis_pk" PRIMARY KEY("pengguna","jenis"),
	CONSTRAINT "token_email_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "notifikasi" ADD COLUMN "diemail" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pengguna" ADD COLUMN "email_terverifikasi" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "token_email" ADD CONSTRAINT "token_email_pengguna_pengguna_id_fk" FOREIGN KEY ("pengguna") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- akun yang sudah ada sebelum fitur ini dianggap terverifikasi, dan notifikasi lama tidak diemailkan
UPDATE "pengguna" SET "email_terverifikasi" = true;--> statement-breakpoint
UPDATE "notifikasi" SET "diemail" = true;

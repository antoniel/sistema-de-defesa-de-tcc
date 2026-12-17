CREATE TABLE "usuario_assinatura" (
	"id_usuario" integer PRIMARY KEY NOT NULL,
	"mime_type" text NOT NULL,
	"image_base64" text NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "usuario_assinatura" ADD CONSTRAINT "usuario_assinatura_id_usuario_usuario_id_fk" FOREIGN KEY ("id_usuario") REFERENCES "public"."usuario"("id") ON DELETE cascade ON UPDATE no action;
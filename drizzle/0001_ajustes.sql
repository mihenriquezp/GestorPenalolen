CREATE TABLE "ajustes" (
	"clave" text PRIMARY KEY NOT NULL,
	"valor" text,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);

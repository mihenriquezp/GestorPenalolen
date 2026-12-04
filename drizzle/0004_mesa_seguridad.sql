CREATE TABLE IF NOT EXISTS "mesa_seguridad" (
	"id" serial PRIMARY KEY NOT NULL,
	"fecha" date,
	"tema" text NOT NULL,
	"accion" text,
	"barrio_id" integer,
	"sector" text,
	"direccion" text,
	"descripcion" text,
	"seguimiento" text,
	"estado" "estado_tarea" DEFAULT 'pendiente' NOT NULL,
	"fecha_cierre" date,
	"editado" boolean DEFAULT false NOT NULL,
	"origen" text,
	"creado_por_id" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mesa_seguridad" ADD CONSTRAINT "mesa_seguridad_barrio_id_barrios_id_fk" FOREIGN KEY ("barrio_id") REFERENCES "public"."barrios"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mesa_seguridad" ADD CONSTRAINT "mesa_seguridad_creado_por_id_usuarios_id_fk" FOREIGN KEY ("creado_por_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mesa_seguridad_fecha_idx" ON "mesa_seguridad" USING btree ("fecha");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "mesa_seguridad_estado_idx" ON "mesa_seguridad" USING btree ("estado");

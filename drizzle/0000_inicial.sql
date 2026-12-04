CREATE TYPE "public"."estado_tarea" AS ENUM('nuevo', 'no_iniciado', 'en_gestion_interna', 'espera_contraparte', 'resuelto', 'fallido', 'anulado');--> statement-breakpoint
CREATE TYPE "public"."estado_usuario" AS ENUM('sin_cuenta', 'pendiente', 'activo', 'inactivo');--> statement-breakpoint
CREATE TYPE "public"."importancia" AS ENUM('alta', 'media', 'baja');--> statement-breakpoint
CREATE TYPE "public"."rol" AS ENUM('administrador', 'gestor');--> statement-breakpoint
CREATE TABLE "adjuntos" (
	"id" serial PRIMARY KEY NOT NULL,
	"tarea_id" integer NOT NULL,
	"nombre" text NOT NULL,
	"tipo_mime" text,
	"tamano" integer,
	"blob_url" text,
	"datos" "bytea",
	"subido_por_id" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "barrios" (
	"id" serial PRIMARY KEY NOT NULL,
	"codigo" text NOT NULL,
	"nombre" text NOT NULL,
	"alias" text[] DEFAULT '{}'::text[] NOT NULL,
	"color" text DEFAULT '#2563eb' NOT NULL,
	"geometria" jsonb,
	CONSTRAINT "barrios_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "contrapartes" (
	"id" serial PRIMARY KEY NOT NULL,
	"area" text NOT NULL,
	"nombre" text,
	"contacto" text,
	"notas" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "correos" (
	"id" serial PRIMARY KEY NOT NULL,
	"tarea_id" integer NOT NULL,
	"asunto" text,
	"remitente" text,
	"fecha" timestamp with time zone,
	"enlace" text,
	"adjunto_id" integer,
	"subido_por_id" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dependencias" (
	"nudo_id" integer NOT NULL,
	"bloqueada_id" integer NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dependencias_nudo_id_bloqueada_id_pk" PRIMARY KEY("nudo_id","bloqueada_id")
);
--> statement-breakpoint
CREATE TABLE "etiquetas" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	CONSTRAINT "etiquetas_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "historial" (
	"id" serial PRIMARY KEY NOT NULL,
	"tarea_id" integer NOT NULL,
	"usuario_id" integer,
	"campo" text NOT NULL,
	"valor_anterior" text,
	"valor_nuevo" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notas" (
	"id" serial PRIMARY KEY NOT NULL,
	"tarea_id" integer NOT NULL,
	"autor_id" integer,
	"texto" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tarea_contrapartes" (
	"tarea_id" integer NOT NULL,
	"contraparte_id" integer NOT NULL,
	"rol" text,
	CONSTRAINT "tarea_contrapartes_tarea_id_contraparte_id_pk" PRIMARY KEY("tarea_id","contraparte_id")
);
--> statement-breakpoint
CREATE TABLE "tarea_etiquetas" (
	"tarea_id" integer NOT NULL,
	"etiqueta_id" integer NOT NULL,
	CONSTRAINT "tarea_etiquetas_tarea_id_etiqueta_id_pk" PRIMARY KEY("tarea_id","etiqueta_id")
);
--> statement-breakpoint
CREATE TABLE "tareas" (
	"id" serial PRIMARY KEY NOT NULL,
	"padre_id" integer,
	"tipo_id" integer,
	"titulo" text NOT NULL,
	"tema" text,
	"descripcion" text,
	"estado" "estado_tarea" DEFAULT 'nuevo' NOT NULL,
	"importancia" "importancia" DEFAULT 'media' NOT NULL,
	"es_nudo" boolean DEFAULT false NOT NULL,
	"barrio_id" integer,
	"direccion" text,
	"lat" double precision,
	"lng" double precision,
	"responsable_id" integer,
	"fecha_ingreso" date DEFAULT CURRENT_DATE NOT NULL,
	"fecha_problema" date,
	"fecha_termino" date,
	"fecha_cierre" date,
	"resultado" text,
	"origen" text,
	"creado_por_id" integer,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tipos_tarea" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"color" text DEFAULT '#64748b' NOT NULL,
	CONSTRAINT "tipos_tarea_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "tokens_verificacion" (
	"token" text PRIMARY KEY NOT NULL,
	"usuario_id" integer NOT NULL,
	"email" text NOT NULL,
	"proposito" text NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"cargo" text,
	"email" text,
	"password_hash" text,
	"rol" "rol" DEFAULT 'gestor' NOT NULL,
	"estado" "estado_usuario" DEFAULT 'sin_cuenta' NOT NULL,
	"email_verificado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_subido_por_id_usuarios_id_fk" FOREIGN KEY ("subido_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correos" ADD CONSTRAINT "correos_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correos" ADD CONSTRAINT "correos_adjunto_id_adjuntos_id_fk" FOREIGN KEY ("adjunto_id") REFERENCES "public"."adjuntos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correos" ADD CONSTRAINT "correos_subido_por_id_usuarios_id_fk" FOREIGN KEY ("subido_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_nudo_id_tareas_id_fk" FOREIGN KEY ("nudo_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_bloqueada_id_tareas_id_fk" FOREIGN KEY ("bloqueada_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial" ADD CONSTRAINT "historial_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "historial" ADD CONSTRAINT "historial_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas" ADD CONSTRAINT "notas_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas" ADD CONSTRAINT "notas_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarea_contrapartes" ADD CONSTRAINT "tarea_contrapartes_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarea_contrapartes" ADD CONSTRAINT "tarea_contrapartes_contraparte_id_contrapartes_id_fk" FOREIGN KEY ("contraparte_id") REFERENCES "public"."contrapartes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarea_etiquetas" ADD CONSTRAINT "tarea_etiquetas_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarea_etiquetas" ADD CONSTRAINT "tarea_etiquetas_etiqueta_id_etiquetas_id_fk" FOREIGN KEY ("etiqueta_id") REFERENCES "public"."etiquetas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_padre_id_tareas_id_fk" FOREIGN KEY ("padre_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_tipo_id_tipos_tarea_id_fk" FOREIGN KEY ("tipo_id") REFERENCES "public"."tipos_tarea"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_barrio_id_barrios_id_fk" FOREIGN KEY ("barrio_id") REFERENCES "public"."barrios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_responsable_id_usuarios_id_fk" FOREIGN KEY ("responsable_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_creado_por_id_usuarios_id_fk" FOREIGN KEY ("creado_por_id") REFERENCES "public"."usuarios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tokens_verificacion" ADD CONSTRAINT "tokens_verificacion_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "historial_tarea_idx" ON "historial" USING btree ("tarea_id");--> statement-breakpoint
CREATE INDEX "tareas_padre_idx" ON "tareas" USING btree ("padre_id");--> statement-breakpoint
CREATE INDEX "tareas_estado_idx" ON "tareas" USING btree ("estado");--> statement-breakpoint
CREATE INDEX "tareas_termino_idx" ON "tareas" USING btree ("fecha_termino");--> statement-breakpoint
CREATE INDEX "tareas_barrio_idx" ON "tareas" USING btree ("barrio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_idx" ON "usuarios" USING btree (lower("email"));
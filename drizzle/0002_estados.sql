-- Simplifica los estados: Pendiente, Resuelto, Fallido, Descartado (antes «Anulado»).
-- Nuevo / No iniciado / En gestión interna / Espera contraparte pasan a Pendiente.
ALTER TYPE "public"."estado_tarea" RENAME TO "estado_tarea_antiguo";--> statement-breakpoint
CREATE TYPE "public"."estado_tarea" AS ENUM('pendiente', 'resuelto', 'fallido', 'descartado');--> statement-breakpoint
ALTER TABLE "tareas" ALTER COLUMN "estado" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "tareas" ALTER COLUMN "estado" SET DATA TYPE "public"."estado_tarea" USING (
  CASE "estado"::text
    WHEN 'resuelto' THEN 'resuelto'
    WHEN 'fallido' THEN 'fallido'
    WHEN 'anulado' THEN 'descartado'
    ELSE 'pendiente'
  END
)::"public"."estado_tarea";--> statement-breakpoint
ALTER TABLE "tareas" ALTER COLUMN "estado" SET DEFAULT 'pendiente';--> statement-breakpoint
DROP TYPE "public"."estado_tarea_antiguo";

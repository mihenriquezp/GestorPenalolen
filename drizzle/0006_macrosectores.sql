-- «Barrios» pasa a llamarse «Macrosectores» (la tabla conserva el nombre «barrios»).
-- SQL idempotente: las vistas previas de Vercel pueden compartir la base.
ALTER TABLE "barrios" ADD COLUMN IF NOT EXISTS "orden" integer DEFAULT 100 NOT NULL;
--> statement-breakpoint
-- PN (Peñalolén Norte) pasa a ser Peñalolén Alto Norte, conservando sus tareas y su polígono (supuesto sin confirmar).
UPDATE "barrios" SET "codigo" = 'PAN'
WHERE "codigo" = 'PN' AND NOT EXISTS (SELECT 1 FROM "barrios" WHERE "codigo" = 'PAN');
--> statement-breakpoint
INSERT INTO "barrios" ("codigo", "nombre", "alias", "color", "orden") VALUES
  ('SL', 'San Luis', ARRAY['SAN LUIS'], '#16a34a', 1),
  ('LH', 'Lo Hermida', ARRAY['LO HERMIDA'], '#2563eb', 2),
  ('LF', 'La Faena', ARRAY['LA FAENA','FAENA'], '#ea580c', 3),
  ('PAN', 'Peñalolén Alto Norte', ARRAY['PN','PEÑALOLEN NORTE','PEÑALOLÉN NORTE','PEÑALOLEN ALTO NORTE','PAN'], '#db2777', 4),
  ('PNU', 'Peñalolén Nuevo', ARRAY['PEÑALOLEN NUEVO','PEÑALOLÉN NUEVO'], '#0891b2', 5),
  ('PAS', 'Peñalolén Alto Sur', ARRAY['PEÑALOLEN ALTO SUR','PAS'], '#9333ea', 6),
  ('PHLH', 'Plan Habitar Lo Hermida', ARRAY['PLAN HABITAR','PLAN HABITAR LO HERMIDA','PHLH'], '#0d9488', 7),
  ('ADM', 'Administrativo', ARRAY['ADMINISTRATIVO','ADMINISTRATIVA'], '#64748b', 8),
  ('POL', 'Político', ARRAY['POLITICO','POLÍTICO','POLITICA','POLÍTICA'], '#b45309', 9)
ON CONFLICT ("codigo") DO UPDATE SET "nombre" = EXCLUDED."nombre", "alias" = EXCLUDED."alias", "orden" = EXCLUDED."orden";
--> statement-breakpoint
-- Barrios antiguos que no son macrosector (p. ej. PA, ambiguo entre Alto Norte y Alto Sur):
-- sus tareas quedan sin macrosector, pero reciben una etiqueta con el nombre anterior para no perder el dato.
INSERT INTO "etiquetas" ("nombre")
SELECT DISTINCT b."nombre" FROM "barrios" b JOIN "tareas" t ON t."barrio_id" = b."id"
WHERE b."codigo" NOT IN ('SL','LH','LF','PAN','PNU','PAS','PHLH','ADM','POL') AND b."geometria" IS NULL
ON CONFLICT ("nombre") DO NOTHING;
--> statement-breakpoint
INSERT INTO "tarea_etiquetas" ("tarea_id", "etiqueta_id")
SELECT t."id", e."id" FROM "tareas" t
JOIN "barrios" b ON b."id" = t."barrio_id"
JOIN "etiquetas" e ON e."nombre" = b."nombre"
WHERE b."codigo" NOT IN ('SL','LH','LF','PAN','PNU','PAS','PHLH','ADM','POL') AND b."geometria" IS NULL
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- En la mesa de seguridad el nombre anterior se guarda como texto en «sector».
UPDATE "mesa_seguridad" m SET "sector" = coalesce(m."sector", b."nombre"), "barrio_id" = NULL
FROM "barrios" b
WHERE b."id" = m."barrio_id" AND b."codigo" NOT IN ('SL','LH','LF','PAN','PNU','PAS','PHLH','ADM','POL') AND b."geometria" IS NULL;
--> statement-breakpoint
UPDATE "tareas" SET "barrio_id" = NULL
WHERE "barrio_id" IN (SELECT "id" FROM "barrios" WHERE "codigo" NOT IN ('SL','LH','LF','PAN','PNU','PAS','PHLH','ADM','POL') AND "geometria" IS NULL);
--> statement-breakpoint
-- Los que tengan un polígono cargado se conservan (se pueden borrar a mano en Administración → Macrosectores y mapa).
DELETE FROM "barrios"
WHERE "codigo" NOT IN ('SL','LH','LF','PAN','PNU','PAS','PHLH','ADM','POL') AND "geometria" IS NULL;

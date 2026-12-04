ALTER TABLE "usuarios" ADD COLUMN IF NOT EXISTS "alias" text[] DEFAULT '{}'::text[] NOT NULL;

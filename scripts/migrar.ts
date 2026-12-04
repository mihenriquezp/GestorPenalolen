/**
 * Se ejecuta en cada despliegue (antes de `next build`):
 * 1. Aplica las migraciones pendientes de la base de datos.
 * 2. Crea los barrios y tipos de tarea iniciales si no existen.
 * 3. Crea el primer administrador (ADMIN_EMAIL / ADMIN_PASSWORD) si no hay ninguno.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { BARRIOS_INICIALES, TIPOS_INICIALES } from "../src/lib/constantes";
import { normalizarEmail } from "../src/lib/correo-dominio";
import { consolidarTodasLasContrapartes } from "../src/lib/unir-personas";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.warn("⚠ DATABASE_URL no está definida: se omiten las migraciones.");
    return;
  }
  const cliente = postgres(url, { prepare: false, max: 1 });
  const db = drizzle(cliente, { schema });

  console.log("→ Aplicando migraciones…");
  await migrate(db, { migrationsFolder: "drizzle" });

  for (const b of BARRIOS_INICIALES) {
    await db.insert(schema.barrios).values(b).onConflictDoNothing({ target: schema.barrios.codigo });
  }
  for (const t of TIPOS_INICIALES) {
    await db.insert(schema.tiposTarea).values(t).onConflictDoNothing({ target: schema.tiposTarea.nombre });
  }

  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.usuarios)
    .where(eq(schema.usuarios.rol, "administrador"));
  if (n === 0) {
    const email = process.env.ADMIN_EMAIL;
    const clave = process.env.ADMIN_PASSWORD;
    if (email && clave) {
      await db.insert(schema.usuarios).values({
        nombre: process.env.ADMIN_NOMBRE || "Administrador",
        email: normalizarEmail(email),
        passwordHash: await bcrypt.hash(clave, 10),
        rol: "administrador",
        estado: "activo",
        emailVerificadoEn: new Date(),
      });
      console.log(`✓ Administrador inicial creado: ${normalizarEmail(email)}`);
    } else {
      console.warn("⚠ No hay administradores. Define ADMIN_EMAIL y ADMIN_PASSWORD y vuelve a desplegar.");
    }
  }
  // Personas ya unidas: sus nombres repetidos en Contrapartes («Interno · Santi», etc.) quedan en uno solo.
  const quitadas = await consolidarTodasLasContrapartes(db);
  if (quitadas) console.log(`✓ ${quitadas} contraparte(s) repetida(s) de personas unidas`);
  console.log("✓ Base de datos lista");
  await cliente.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

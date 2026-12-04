/** Uso: npm run importar -- "ruta/al/archivo.xlsx" [--reemplazar | --agregar]  (por defecto actualiza lo ya importado) */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { importarExcel } from "../src/lib/importar-excel";

async function main() {
  const archivo = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!archivo) throw new Error("Indica la ruta del Excel");
  const cliente = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 });
  const db = drizzle(cliente, { schema });
  const r = await importarExcel(db, readFileSync(archivo), { modo: process.argv.includes("--reemplazar") ? "reemplazar" : process.argv.includes("--agregar") ? "agregar" : "actualizar" });
  console.log(r);
  await cliente.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

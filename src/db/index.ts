import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  // eslint-disable-next-line no-var
  var __pg: ReturnType<typeof postgres> | undefined;
}

function crearCliente() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta la variable DATABASE_URL");
  // prepare:false permite usar el pooler de Neon/Supabase.
  return postgres(url, { prepare: false, max: process.env.VERCEL ? 1 : 5 });
}

const cliente = globalThis.__pg ?? crearCliente();
if (process.env.NODE_ENV !== "production") globalThis.__pg = cliente;

export const db = drizzle(cliente, { schema });
export { schema };

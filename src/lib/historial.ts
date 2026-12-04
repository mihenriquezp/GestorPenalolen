import "server-only";
import { db } from "@/db";
import { historial } from "@/db/schema";

export async function registrar(tareaId: number, usuarioId: number | null, campo: string, antes: unknown, despues: unknown) {
  const a = antes == null || antes === "" ? null : String(antes);
  const d = despues == null || despues === "" ? null : String(despues);
  if (a === d) return;
  await db.insert(historial).values({ tareaId, usuarioId, campo, valorAnterior: a, valorNuevo: d });
}

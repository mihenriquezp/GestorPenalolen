import "server-only";
import { and, eq, ilike, ne } from "drizzle-orm";
import { db } from "@/db";
import { ajustes, usuarios } from "@/db/schema";

const CLAVE_RESPONSABLE = "responsable_defecto";
/** Si nadie lo ha configurado, se usa el primer usuario cuyo nombre empiece con esto. */
const NOMBRE_SUGERIDO = "Yerko";

export async function leerAjuste(clave: string): Promise<{ existe: boolean; valor: string | null }> {
  const [a] = await db.select().from(ajustes).where(eq(ajustes.clave, clave));
  return { existe: !!a, valor: a?.valor ?? null };
}

export async function guardarAjuste(clave: string, valor: string | null) {
  await db
    .insert(ajustes)
    .values({ clave, valor })
    .onConflictDoUpdate({ target: ajustes.clave, set: { valor, actualizadoEn: new Date() } });
}

/**
 * Persona a la que quedan asignadas las tareas nuevas o importadas sin responsable.
 * Si un administrador lo eligió, se usa ese; si nunca se configuró, se busca a «Yerko».
 * Devuelve null si no hay nadie (o si la persona elegida fue desactivada).
 */
export async function responsablePorDefecto(): Promise<number | null> {
  const { existe, valor } = await leerAjuste(CLAVE_RESPONSABLE);
  if (existe) {
    if (!valor) return null;
    const [u] = await db
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(and(eq(usuarios.id, Number(valor)), ne(usuarios.estado, "inactivo")));
    return u?.id ?? null;
  }
  const [sugerido] = await db
    .select({ id: usuarios.id })
    .from(usuarios)
    .where(and(ilike(usuarios.nombre, `${NOMBRE_SUGERIDO}%`), ne(usuarios.estado, "inactivo")))
    .orderBy(usuarios.id)
    .limit(1);
  return sugerido?.id ?? null;
}

export async function fijarResponsablePorDefecto(id: number | null) {
  await guardarAjuste(CLAVE_RESPONSABLE, id ? String(id) : null);
}

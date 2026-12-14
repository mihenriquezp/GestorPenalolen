/**
 * Une varias personas que en realidad son la misma (p. ej. «Santi», «Santiago» y «Santiago Vargas»,
 * que llegaron así desde el Excel). Todo lo de las demás pasa a la persona principal, sus nombres quedan
 * guardados como «otros nombres» (alias) de la principal —así la próxima importación del Excel no las vuelve
 * a crear— y luego se eliminan.
 */
import { and, eq, inArray } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "../db/schema";

type DB = PostgresJsDatabase<typeof schema>;

/** Error con un mensaje pensado para mostrarse tal cual a quien administra. */
export class ErrorUnion extends Error {}

const CLAVE_RESPONSABLE = "responsable_defecto";

export const normalNombre = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

/** Junta listas de nombres sin repetir (ignorando tildes y mayúsculas) y sin el nombre principal. */
export function juntarAlias(principal: string, ...listas: string[][]): string[] {
  const vistos = new Set([normalNombre(principal)]);
  const r: string[] = [];
  for (const a of listas.flat()) {
    const k = normalNombre(a);
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    r.push(a.trim());
  }
  return r;
}

export type ResultadoUnion = { principal: string; unidas: string[]; tareas: number; contrapartes: number };

export async function unirPersonas(db: DB, principalId: number, otrosIds: number[], autorId: number | null): Promise<ResultadoUnion> {
  const ids = [...new Set(otrosIds)].filter((id) => id !== principalId);
  if (!ids.length) throw new ErrorUnion("Elige al menos una persona para unir con la principal.");
  return db.transaction(async (tx) => {
    const [principal] = await tx.select().from(schema.usuarios).where(eq(schema.usuarios.id, principalId));
    if (!principal) throw new ErrorUnion("No se encontró a la persona principal.");
    const otros = await tx.select().from(schema.usuarios).where(inArray(schema.usuarios.id, ids));
    if (otros.length !== ids.length) throw new ErrorUnion("No se encontró a una de las personas.");
    const conCuenta = otros.filter((o) => o.estado === "activo" || o.passwordHash);
    if (conCuenta.length) {
      throw new ErrorUnion(
        principal.passwordHash
          ? `${conCuenta.map((o) => o.nombre).join(", ")} ya tiene cuenta propia, igual que ${principal.nombre}. No se pueden unir dos cuentas en uso.`
          : `${conCuenta[0].nombre} ya tiene cuenta propia: elígela como persona principal.`,
      );
    }

    // Tareas a cargo: se registra el cambio en el historial de cada una.
    const tareas = await tx
      .select({ id: schema.tareas.id, responsableId: schema.tareas.responsableId })
      .from(schema.tareas)
      .where(inArray(schema.tareas.responsableId, ids));
    if (tareas.length) {
      await tx.update(schema.tareas).set({ responsableId: principalId, actualizadoEn: new Date() }).where(inArray(schema.tareas.responsableId, ids));
      const nombre = new Map(otros.map((o) => [o.id, o.nombre]));
      for (let i = 0; i < tareas.length; i += 500) {
        await tx.insert(schema.historial).values(
          tareas.slice(i, i + 500).map((t) => ({
            tareaId: t.id,
            usuarioId: autorId,
            campo: "Responsable",
            valorAnterior: nombre.get(t.responsableId!) ?? null,
            valorNuevo: `${principal.nombre} (misma persona)`,
          })),
        );
      }
    }

    // Todo lo demás que apunta a esas personas (autoría de tareas, notas, archivos, correos, historial, mesa).
    await tx.update(schema.tareas).set({ creadoPorId: principalId }).where(inArray(schema.tareas.creadoPorId, ids));
    await tx.update(schema.notas).set({ autorId: principalId }).where(inArray(schema.notas.autorId, ids));
    await tx.update(schema.adjuntos).set({ subidoPorId: principalId }).where(inArray(schema.adjuntos.subidoPorId, ids));
    await tx.update(schema.correos).set({ subidoPorId: principalId }).where(inArray(schema.correos.subidoPorId, ids));
    await tx.update(schema.historial).set({ usuarioId: principalId }).where(inArray(schema.historial.usuarioId, ids));
    await tx.update(schema.mesaSeguridad).set({ creadoPorId: principalId }).where(inArray(schema.mesaSeguridad.creadoPorId, ids));
    await tx
      .update(schema.ajustes)
      .set({ valor: String(principalId), actualizadoEn: new Date() })
      .where(and(eq(schema.ajustes.clave, CLAVE_RESPONSABLE), inArray(schema.ajustes.valor, ids.map(String))));

    // La principal se queda con los nombres de las demás como «otros nombres».
    const alias = juntarAlias(principal.nombre, principal.alias, ...otros.map((o) => [o.nombre, ...o.alias]));
    // Primero se eliminan las demás (así un correo reservado puede pasar a la principal sin chocar).
    await tx.delete(schema.usuarios).where(inArray(schema.usuarios.id, ids));
    await tx
      .update(schema.usuarios)
      .set({
        alias,
        cargo: principal.cargo ?? otros.find((o) => o.cargo)?.cargo ?? null,
        email: principal.email ?? (otros.length === 1 && otros[0].estado === "sin_cuenta" ? otros[0].email : null),
      })
      .where(eq(schema.usuarios.id, principalId));

    // Los nombres también pudieron entrar como contrapartes «Interno» (columna «Revisar» del Excel): se dejan en una sola.
    const contrapartes = await consolidarContrapartes(tx as unknown as DB, { nombre: principal.nombre, alias });

    return { principal: principal.nombre, unidas: otros.map((o) => o.nombre), tareas: tareas.length, contrapartes };
  });
}

/**
 * Deja una sola contraparte para una persona del equipo: toda contraparte cuyo nombre (o área, si no tiene nombre)
 * sea el nombre o uno de los «otros nombres» de la persona se junta en una «Interno · <nombre principal>».
 * Devuelve cuántas contrapartes duplicadas se eliminaron.
 */
export async function consolidarContrapartes(db: DB, persona: { nombre: string; alias: string[] }): Promise<number> {
  const claves = new Set([persona.nombre, ...persona.alias].map(normalNombre).filter(Boolean));
  if (claves.size < 2) return 0;
  const todas = await db.select().from(schema.contrapartes);
  const iguales = todas.filter((c) => claves.has(normalNombre(c.nombre ?? c.area)));
  if (!iguales.length) return 0;
  // Se conserva la que ya tiene el nombre principal (preferentemente «Interno»); si no hay, la primera.
  const n = normalNombre(persona.nombre);
  const ordenadas = [...iguales].sort(
    (a, b) =>
      Number(normalNombre(b.nombre ?? b.area) === n) - Number(normalNombre(a.nombre ?? a.area) === n) ||
      Number(b.area === "Interno") - Number(a.area === "Interno") ||
      a.id - b.id,
  );
  const [queda, ...sobran] = ordenadas;
  await db
    .update(schema.contrapartes)
    .set({
      area: "Interno",
      nombre: persona.nombre,
      contacto: queda.contacto ?? sobran.find((c) => c.contacto)?.contacto ?? null,
      notas: queda.notas ?? sobran.find((c) => c.notas)?.notas ?? null,
    })
    .where(eq(schema.contrapartes.id, queda.id));
  if (!sobran.length) return 0;
  const ids = sobran.map((c) => c.id);
  // Pasa los vínculos con tareas a la que queda (sin repetir) y borra las demás.
  const vinculos = await db.select().from(schema.tareaContrapartes).where(inArray(schema.tareaContrapartes.contraparteId, ids));
  if (vinculos.length) {
    await db
      .insert(schema.tareaContrapartes)
      .values(vinculos.map((v) => ({ tareaId: v.tareaId, contraparteId: queda.id, rol: v.rol })))
      .onConflictDoNothing();
  }
  await db.delete(schema.contrapartes).where(inArray(schema.contrapartes.id, ids));
  return ids.length;
}

/** Aplica `consolidarContrapartes` a todas las personas con «otros nombres» (p. ej. tras unirlas antes de este arreglo). */
export async function consolidarTodasLasContrapartes(db: DB): Promise<number> {
  let total = 0;
  for (const u of await db.select({ nombre: schema.usuarios.nombre, alias: schema.usuarios.alias }).from(schema.usuarios)) {
    if (u.alias.length) total += await consolidarContrapartes(db, u);
  }
  return total;
}

/**
 * Sugiere grupos de posibles duplicados: nombres cuya primera palabra empieza igual que la de otro
 * (Santi / Santiago / Santiago Vargas). Es solo una ayuda; quien administra decide.
 */
export function posiblesDuplicados(personas: { id: number; nombre: string }[]): { id: number; nombre: string }[][] {
  const primera = (n: string) => normalNombre(n).split(" ")[0] ?? "";
  const grupos: { id: number; nombre: string }[][] = [];
  const usados = new Set<number>();
  const orden = [...personas].sort((a, b) => primera(a.nombre).length - primera(b.nombre).length);
  for (const p of orden) {
    if (usados.has(p.id)) continue;
    const base = primera(p.nombre);
    if (base.length < 3) continue;
    const grupo = orden.filter((q) => !usados.has(q.id) && primera(q.nombre).startsWith(base));
    if (grupo.length > 1) {
      grupo.forEach((q) => usados.add(q.id));
      grupos.push(grupo);
    }
  }
  return grupos;
}

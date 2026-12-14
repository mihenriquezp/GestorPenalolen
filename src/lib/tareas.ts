import "server-only";
import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { barrios, etiquetas, tareaEtiquetas, tareas, tiposTarea, usuarios } from "@/db/schema";
import { DIAS_ALERTA, DIAS_NUEVA, ESTADOS_ABIERTOS, ESTADOS_CERRADOS } from "./constantes";
import { hoy, sumarDias } from "./fechas";

export type Filtros = {
  q?: string;
  estado?: string; // un estado, o "abiertas" | "cerradas" | "todas" (vacío: abiertas, o todas si hay búsqueda)
  importancia?: string;
  barrio?: string; // código
  tipo?: string; // id
  responsable?: string; // id | "yo" | "sin"
  etiqueta?: string; // id
  plazo?: string; // vencidas | por_vencer | en_plazo | sin_plazo | recientes (pendientes ingresadas hace ≤ DIAS_NUEVA días)
  orden?: string; // plazo | importancia | estado | tema | barrio | tipo | ingreso | etiqueta
  subtareas?: string; // "si" para incluirlas en el listado
};

export const ORDENES = [
  { valor: "plazo", etiqueta: "Tiempo para el plazo" },
  { valor: "importancia", etiqueta: "Importancia" },
  { valor: "estado", etiqueta: "Estado" },
  { valor: "tema", etiqueta: "Tema" },
  { valor: "barrio", etiqueta: "Macrosector" },
  { valor: "etiqueta", etiqueta: "Etiqueta" },
  { valor: "ingreso", etiqueta: "Más recientes" },
];

const pesoImportancia = sql`CASE ${tareas.importancia} WHEN 'alta' THEN 3 WHEN 'media' THEN 2 ELSE 1 END`;
const esCerrada = sql`${tareas.estado} IN ('resuelto','fallido','descartado')`;

export function condicionesFiltros(f: Filtros, usuarioId?: number): SQL[] {
  const c: SQL[] = [];
  const h = hoy();
  if (f.subtareas !== "si") c.push(isNull(tareas.padreId));
  if (f.q) {
    const p = `%${f.q}%`;
    c.push(or(ilike(tareas.titulo, p), ilike(tareas.tema, p), ilike(tareas.descripcion, p), ilike(tareas.direccion, p))!);
  }
  // Al buscar por texto, sin estado elegido, se incluyen también las tareas cerradas.
  const est = f.estado || (f.q ? "todas" : "abiertas");
  if (est === "abiertas") c.push(inArray(tareas.estado, ESTADOS_ABIERTOS));
  else if (est === "cerradas") c.push(inArray(tareas.estado, ESTADOS_CERRADOS));
  else if (est !== "todas") c.push(eq(tareas.estado, est as never));
  if (f.importancia) c.push(eq(tareas.importancia, f.importancia as never));
  if (f.barrio === "sin") c.push(isNull(tareas.barrioId));
  else if (f.barrio) c.push(eq(barrios.codigo, f.barrio));
  if (f.tipo) c.push(eq(tareas.tipoId, Number(f.tipo)));
  if (f.responsable === "yo" && usuarioId) c.push(eq(tareas.responsableId, usuarioId));
  else if (f.responsable === "sin") c.push(isNull(tareas.responsableId));
  else if (f.responsable) c.push(eq(tareas.responsableId, Number(f.responsable)));
  if (f.etiqueta)
    c.push(
      sql`EXISTS (SELECT 1 FROM ${tareaEtiquetas} te WHERE te.tarea_id = ${tareas.id} AND te.etiqueta_id = ${Number(f.etiqueta)})`,
    );
  if (f.plazo === "vencidas") c.push(sql`NOT ${esCerrada} AND ${tareas.fechaTermino} < ${h}`);
  if (f.plazo === "por_vencer")
    c.push(sql`NOT ${esCerrada} AND ${tareas.fechaTermino} BETWEEN ${h} AND ${sumarDias(h, DIAS_ALERTA)}`);
  if (f.plazo === "en_plazo") c.push(sql`NOT ${esCerrada} AND ${tareas.fechaTermino} > ${sumarDias(h, DIAS_ALERTA)}`);
  if (f.plazo === "recientes") c.push(sql`NOT ${esCerrada} AND ${tareas.fechaIngreso} >= ${sumarDias(h, -DIAS_NUEVA)}`);
  if (f.plazo === "sin_plazo") c.push(sql`NOT ${esCerrada} AND ${tareas.fechaTermino} IS NULL`);
  return c;
}

function ordenSql(orden: string | undefined): SQL[] {
  const plazo = [sql`${esCerrada}`, sql`${tareas.fechaTermino} ASC NULLS LAST`];
  switch (orden) {
    case "importancia":
      return [sql`${pesoImportancia} DESC`, ...plazo];
    case "estado":
      return [sql`${tareas.estado} ASC`, ...plazo];
    case "tema":
      return [sql`lower(${tareas.tema}) ASC NULLS LAST`, ...plazo];
    case "barrio":
      return [sql`${barrios.orden} ASC NULLS LAST`, sql`${barrios.nombre} ASC`, ...plazo];
    case "tipo":
      return [sql`${tiposTarea.nombre} ASC NULLS LAST`, ...plazo];
    case "etiqueta":
      return [
        sql`(SELECT min(e.nombre) FROM ${tareaEtiquetas} te JOIN ${etiquetas} e ON e.id = te.etiqueta_id WHERE te.tarea_id = ${tareas.id}) ASC NULLS LAST`,
        ...plazo,
      ];
    case "ingreso":
      return [sql`${tareas.fechaIngreso} DESC`, sql`${tareas.id} DESC`];
    default:
      return [...plazo, sql`${pesoImportancia} DESC`];
  }
}

export const columnasListado = {
  id: tareas.id,
  padreId: tareas.padreId,
  titulo: tareas.titulo,
  tema: tareas.tema,
  estado: tareas.estado,
  importancia: tareas.importancia,
  esNudo: tareas.esNudo,
  fechaIngreso: tareas.fechaIngreso,
  fechaTermino: tareas.fechaTermino,
  fechaCierre: tareas.fechaCierre,
  direccion: tareas.direccion,
  lat: tareas.lat,
  lng: tareas.lng,
  barrioCodigo: barrios.codigo,
  barrioNombre: barrios.nombre,
  barrioColor: barrios.color,
  tipoNombre: tiposTarea.nombre,
  tipoColor: tiposTarea.color,
  responsableId: tareas.responsableId,
  responsableNombre: usuarios.nombre,
  subtareas: sql<number>`(SELECT count(*)::int FROM tareas s WHERE s.padre_id = ${tareas.id})`,
  subtareasAbiertas: sql<number>`(SELECT count(*)::int FROM tareas s WHERE s.padre_id = ${tareas.id} AND s.estado NOT IN ('resuelto','fallido','descartado'))`,
  bloqueada: sql<boolean>`EXISTS (SELECT 1 FROM dependencias d JOIN tareas n ON n.id = d.nudo_id WHERE d.bloqueada_id = ${tareas.id} AND n.estado NOT IN ('resuelto','fallido','descartado'))`,
  etiquetas: sql<string[]>`COALESCE((SELECT array_agg(e.nombre ORDER BY e.nombre) FROM ${tareaEtiquetas} te JOIN ${etiquetas} e ON e.id = te.etiqueta_id WHERE te.tarea_id = ${tareas.id}), '{}')`,
};

export type FilaTarea = Awaited<ReturnType<typeof listarTareas>>[number];

export async function listarTareas(f: Filtros, usuarioId?: number, limite = 500) {
  return db
    .select(columnasListado)
    .from(tareas)
    .leftJoin(barrios, eq(barrios.id, tareas.barrioId))
    .leftJoin(tiposTarea, eq(tiposTarea.id, tareas.tipoId))
    .leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
    .where(and(...condicionesFiltros(f, usuarioId)))
    .orderBy(...ordenSql(f.orden))
    .limit(limite);
}

/** Cuántas tareas cumplen los filtros (sin límite). */
export async function contarTareas(f: Filtros, usuarioId?: number) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(tareas)
    .leftJoin(barrios, eq(barrios.id, tareas.barrioId))
    .where(and(...condicionesFiltros(f, usuarioId)));
  return r?.n ?? 0;
}

/** Opciones para los filtros y formularios. */
export async function catalogos() {
  const [bs, ts, us, es] = await Promise.all([
    db.select().from(barrios).orderBy(asc(barrios.orden), asc(barrios.nombre)),
    db.select().from(tiposTarea).orderBy(asc(tiposTarea.id)),
    db
      .select({ id: usuarios.id, nombre: usuarios.nombre, estado: usuarios.estado })
      .from(usuarios)
      .orderBy(asc(usuarios.nombre)),
    db.select().from(etiquetas).orderBy(asc(etiquetas.nombre)),
  ]);
  return { barrios: bs, tipos: ts, usuarios: us.filter((u) => u.estado !== "inactivo"), etiquetas: es };
}


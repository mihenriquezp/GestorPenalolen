import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { hoy } from "./fechas";

export type FiltroKpi = { desde?: string; hasta?: string; tipo?: string; barrio?: string };

export type Indicadores = {
  total: number;
  abiertas: number;
  abiertasVencidas: number;
  resueltas: number;
  aTiempo: number;
  tarde: number;
  fallidas: number;
  descartadas: number;
  nivelServicio: number | null; // 0..1
  diasResolucion: number | null;
  diasLatencia: number | null;
};

function donde(f: FiltroKpi, alias = "t"): SQL {
  const partes: SQL[] = [sql.raw(`${alias}.padre_id IS NULL`)];
  if (f.desde) partes.push(sql`${sql.raw(alias)}.fecha_ingreso >= ${f.desde}`);
  if (f.hasta) partes.push(sql`${sql.raw(alias)}.fecha_ingreso <= ${f.hasta}`);
  if (f.tipo) partes.push(sql`${sql.raw(alias)}.tipo_id = ${Number(f.tipo)}`);
  if (f.barrio) partes.push(sql`${sql.raw(alias)}.barrio_id = (SELECT id FROM barrios WHERE codigo = ${f.barrio})`);
  return sql.join(partes, sql` AND `);
}

function agregados(h: string) {
  return sql`
    count(*)::int AS total,
    count(*) FILTER (WHERE t.estado NOT IN ('resuelto','fallido','descartado'))::int AS abiertas,
    count(*) FILTER (WHERE t.estado NOT IN ('resuelto','fallido','descartado') AND t.fecha_termino < ${h})::int AS abiertas_vencidas,
    count(*) FILTER (WHERE t.estado = 'resuelto')::int AS resueltas,
    count(*) FILTER (WHERE t.estado = 'resuelto' AND (t.fecha_termino IS NULL OR t.fecha_cierre <= t.fecha_termino))::int AS a_tiempo,
    count(*) FILTER (WHERE t.estado = 'resuelto' AND t.fecha_cierre > t.fecha_termino)::int AS tarde,
    count(*) FILTER (WHERE t.estado = 'fallido')::int AS fallidas,
    count(*) FILTER (WHERE t.estado = 'descartado')::int AS descartadas,
    avg(t.fecha_cierre - t.fecha_ingreso) FILTER (WHERE t.estado = 'resuelto') AS dias_resolucion,
    avg(t.fecha_ingreso - t.fecha_problema) FILTER (WHERE t.fecha_problema IS NOT NULL) AS dias_latencia`;
}

function aIndicadores(r: Record<string, unknown>): Indicadores {
  const n = (k: string) => Number(r[k] ?? 0);
  const evaluadas = n("a_tiempo") + n("tarde") + n("fallidas") + n("abiertas_vencidas");
  return {
    total: n("total"),
    abiertas: n("abiertas"),
    abiertasVencidas: n("abiertas_vencidas"),
    resueltas: n("resueltas"),
    aTiempo: n("a_tiempo"),
    tarde: n("tarde"),
    fallidas: n("fallidas"),
    descartadas: n("descartadas"),
    nivelServicio: evaluadas ? n("a_tiempo") / evaluadas : null,
    diasResolucion: r.dias_resolucion == null ? null : Number(r.dias_resolucion),
    diasLatencia: r.dias_latencia == null ? null : Number(r.dias_latencia),
  };
}

export async function indicadoresGenerales(f: FiltroKpi): Promise<Indicadores> {
  const r = await db.execute(sql`SELECT ${agregados(hoy())} FROM tareas t WHERE ${donde(f)}`);
  return aIndicadores(r[0] as Record<string, unknown>);
}

export type GrupoKpi = Indicadores & { clave: string; nombre: string; color: string | null };

export async function indicadoresPor(dimension: "barrio" | "tipo" | "tema" | "responsable" | "etiqueta", f: FiltroKpi, limite = 20): Promise<GrupoKpi[]> {
  const h = hoy();
  let q: SQL;
  if (dimension === "barrio")
    q = sql`SELECT coalesce(b.codigo,'—') AS clave, coalesce(b.nombre,'Sin barrio') AS nombre, b.color, ${agregados(h)}
      FROM tareas t LEFT JOIN barrios b ON b.id = t.barrio_id WHERE ${donde(f)} GROUP BY b.codigo, b.nombre, b.color`;
  else if (dimension === "tipo")
    q = sql`SELECT coalesce(tt.id::text,'—') AS clave, coalesce(tt.nombre,'Sin tipo') AS nombre, tt.color, ${agregados(h)}
      FROM tareas t LEFT JOIN tipos_tarea tt ON tt.id = t.tipo_id WHERE ${donde(f)} GROUP BY tt.id, tt.nombre, tt.color`;
  else if (dimension === "responsable")
    q = sql`SELECT coalesce(u.id::text,'—') AS clave, coalesce(u.nombre,'Sin responsable') AS nombre, NULL AS color, ${agregados(h)}
      FROM tareas t LEFT JOIN usuarios u ON u.id = t.responsable_id WHERE ${donde(f)} GROUP BY u.id, u.nombre`;
  else if (dimension === "etiqueta")
    q = sql`SELECT e.id::text AS clave, e.nombre, NULL AS color, ${agregados(h)}
      FROM tareas t JOIN tarea_etiquetas te ON te.tarea_id = t.id JOIN etiquetas e ON e.id = te.etiqueta_id WHERE ${donde(f)} GROUP BY e.id, e.nombre`;
  else
    q = sql`SELECT coalesce(t.tema,'Sin tema') AS clave, coalesce(t.tema,'Sin tema') AS nombre, NULL AS color, ${agregados(h)}
      FROM tareas t WHERE ${donde(f)} GROUP BY t.tema`;
  const filas = await db.execute(sql`${q} ORDER BY total DESC LIMIT ${limite}`);
  return (filas as unknown as Record<string, unknown>[]).map((r) => ({
    ...aIndicadores(r),
    clave: String(r.clave),
    nombre: String(r.nombre),
    color: (r.color as string) ?? null,
  }));
}

/** Requerimientos que entran y salen por mes (o semana). */
export async function flujo(f: FiltroKpi, unidad: "month" | "week" = "month") {
  const u = sql.raw(`'${unidad}'`);
  const filas = await db.execute(sql`
    WITH e AS (
      SELECT date_trunc(${u}, t.fecha_ingreso)::date AS periodo, count(*)::int AS n FROM tareas t WHERE ${donde(f)} GROUP BY 1
    ), s AS (
      SELECT date_trunc(${u}, t.fecha_cierre)::date AS periodo, count(*)::int AS n,
        count(*) FILTER (WHERE t.estado = 'resuelto' AND (t.fecha_termino IS NULL OR t.fecha_cierre <= t.fecha_termino))::int AS a_tiempo
      FROM tareas t WHERE ${donde(f)} AND t.fecha_cierre IS NOT NULL AND t.estado <> 'descartado' GROUP BY 1
    )
    SELECT to_char(coalesce(e.periodo, s.periodo), 'YYYY-MM-DD') AS periodo,
      coalesce(e.n, 0) AS entradas, coalesce(s.n, 0) AS salidas, coalesce(s.a_tiempo, 0) AS a_tiempo
    FROM e FULL OUTER JOIN s ON s.periodo = e.periodo
    ORDER BY 1`);
  return (filas as unknown as { periodo: string; entradas: number; salidas: number; a_tiempo: number }[]).map((r) => ({
    periodo: r.periodo,
    entradas: Number(r.entradas),
    salidas: Number(r.salidas),
    aTiempo: Number(r.a_tiempo),
  }));
}

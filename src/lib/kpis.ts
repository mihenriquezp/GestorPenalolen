import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { DIAS_ALERTA } from "./constantes";
import { hoy, sumarDias } from "./fechas";

export type FiltroKpi = {
  desde?: string;
  hasta?: string;
  tipo?: string;
  barrio?: string;
  /** "1" = incluir en las métricas de plazos las tareas del Excel, cuyas fechas de ingreso y cierre son estimadas. */
  excel?: string;
};

/**
 * Tareas importadas del Excel cuyas fechas de ingreso y cierre son estimadas
 * (ingreso = vencimiento − 15, cierre = vencimiento). Si alguien cerró la tarea o
 * corrigió esas fechas en la aplicación, deja de considerarse estimada.
 */
function estimada(alias = "t"): SQL {
  const a = sql.raw(alias);
  return sql`(${a}.origen LIKE 'Excel:%' AND NOT EXISTS (
    SELECT 1 FROM historial hx WHERE hx.tarea_id = ${a}.id AND hx.campo IN ('Estado','Fecha de cierre','Fecha de ingreso')))`;
}

/** Condición para las métricas que dependen de fechas reales de ingreso y cierre. */
function fechasReales(f: FiltroKpi, alias = "t"): SQL {
  return f.excel === "1" ? sql`TRUE` : sql`NOT ${estimada(alias)}`;
}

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
  medianaResolucion: number | null;
  /** Días promedio que llevan vencidas las tareas abiertas atrasadas. */
  atrasoAbiertas: number | null;
  /** Resueltas a tiempo / resueltas (con fechas reales). */
  pctATiempo: number | null;
  /** Resueltas / (resueltas + fallidas + descartadas). */
  tasaExito: number | null;
  diasLatencia: number | null;
  /** Días promedio de atraso de las tareas que se cerraron después de su fecha de término. */
  atrasoCerradas: number | null;
  cerradasTarde: number;
  /** Tareas cerradas del Excel con fechas estimadas (excluidas de las métricas de plazos salvo que se pida incluirlas). */
  cerradasEstimadas: number;
};

/** Filtro común. `foto` = situación actual: ignora el rango de fechas de ingreso (solo macrosector). */
function donde(f: FiltroKpi, alias = "t", foto = false): SQL {
  const partes: SQL[] = [sql.raw(`${alias}.padre_id IS NULL`)];
  if (foto) f = { ...f, desde: undefined, hasta: undefined };
  if (f.desde) partes.push(sql`${sql.raw(alias)}.fecha_ingreso >= ${f.desde}`);
  if (f.hasta) partes.push(sql`${sql.raw(alias)}.fecha_ingreso <= ${f.hasta}`);
  if (f.tipo) partes.push(sql`${sql.raw(alias)}.tipo_id = ${Number(f.tipo)}`);
  if (f.barrio) partes.push(sql`${sql.raw(alias)}.barrio_id = (SELECT id FROM barrios WHERE codigo = ${f.barrio})`);
  return sql.join(partes, sql` AND `);
}

function agregados(h: string, f: FiltroKpi) {
  const real = fechasReales(f);
  return sql`
    count(*)::int AS total,
    count(*) FILTER (WHERE t.estado NOT IN ('resuelto','fallido','descartado'))::int AS abiertas,
    count(*) FILTER (WHERE t.estado NOT IN ('resuelto','fallido','descartado') AND t.fecha_termino < ${h})::int AS abiertas_vencidas,
    count(*) FILTER (WHERE t.estado = 'resuelto')::int AS resueltas,
    count(*) FILTER (WHERE t.estado = 'resuelto' AND ${real} AND (t.fecha_termino IS NULL OR t.fecha_cierre <= t.fecha_termino))::int AS a_tiempo,
    count(*) FILTER (WHERE t.estado = 'resuelto' AND ${real} AND t.fecha_cierre > t.fecha_termino)::int AS tarde,
    count(*) FILTER (WHERE t.estado = 'fallido')::int AS fallidas,
    count(*) FILTER (WHERE t.estado = 'descartado')::int AS descartadas,
    avg(t.fecha_cierre - t.fecha_ingreso) FILTER (WHERE t.estado = 'resuelto' AND ${real}) AS dias_resolucion,
    percentile_cont(0.5) WITHIN GROUP (ORDER BY t.fecha_cierre - t.fecha_ingreso) FILTER (WHERE t.estado = 'resuelto' AND ${real}) AS mediana_resolucion,
    avg(${h}::date - t.fecha_termino) FILTER (WHERE t.estado NOT IN ('resuelto','fallido','descartado') AND t.fecha_termino < ${h}) AS atraso_abiertas,
    avg(t.fecha_cierre - t.fecha_termino) FILTER (WHERE t.estado IN ('resuelto','fallido') AND ${real} AND t.fecha_cierre > t.fecha_termino) AS atraso_cerradas,
    count(*) FILTER (WHERE t.estado IN ('resuelto','fallido') AND ${real} AND t.fecha_cierre > t.fecha_termino)::int AS cerradas_tarde,
    count(*) FILTER (WHERE ${estimada()} AND t.estado <> 'pendiente')::int AS cerradas_estimadas,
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
    medianaResolucion: r.mediana_resolucion == null ? null : Number(r.mediana_resolucion),
    atrasoAbiertas: r.atraso_abiertas == null ? null : Number(r.atraso_abiertas),
    pctATiempo: n("a_tiempo") + n("tarde") ? n("a_tiempo") / (n("a_tiempo") + n("tarde")) : null,
    tasaExito: n("resueltas") + n("fallidas") + n("descartadas") ? n("resueltas") / (n("resueltas") + n("fallidas") + n("descartadas")) : null,
    diasLatencia: r.dias_latencia == null ? null : Number(r.dias_latencia),
    atrasoCerradas: r.atraso_cerradas == null ? null : Number(r.atraso_cerradas),
    cerradasTarde: n("cerradas_tarde"),
    cerradasEstimadas: n("cerradas_estimadas"),
  };
}

export async function indicadoresGenerales(f: FiltroKpi): Promise<Indicadores> {
  const r = await db.execute(sql`SELECT ${agregados(hoy(), f)} FROM tareas t WHERE ${donde(f)}`);
  return aIndicadores(r[0] as Record<string, unknown>);
}

export type GrupoKpi = Indicadores & { clave: string; nombre: string; color: string | null };

export async function indicadoresPor(dimension: "barrio" | "tipo" | "tema" | "responsable" | "etiqueta", f: FiltroKpi, limite = 20): Promise<GrupoKpi[]> {
  const h = hoy();
  let q: SQL;
  if (dimension === "barrio")
    q = sql`SELECT coalesce(b.codigo,'—') AS clave, coalesce(b.nombre,'Sin macrosector') AS nombre, b.color, ${agregados(h, f)}
      FROM tareas t LEFT JOIN barrios b ON b.id = t.barrio_id WHERE ${donde(f)} GROUP BY b.codigo, b.nombre, b.color`;
  else if (dimension === "tipo")
    q = sql`SELECT coalesce(tt.id::text,'—') AS clave, coalesce(tt.nombre,'Sin tipo') AS nombre, tt.color, ${agregados(h, f)}
      FROM tareas t LEFT JOIN tipos_tarea tt ON tt.id = t.tipo_id WHERE ${donde(f)} GROUP BY tt.id, tt.nombre, tt.color`;
  else if (dimension === "responsable")
    q = sql`SELECT coalesce(u.id::text,'—') AS clave, coalesce(u.nombre,'Sin responsable') AS nombre, NULL AS color, ${agregados(h, f)}
      FROM tareas t LEFT JOIN usuarios u ON u.id = t.responsable_id WHERE ${donde(f)} GROUP BY u.id, u.nombre`;
  else if (dimension === "etiqueta")
    q = sql`SELECT e.id::text AS clave, e.nombre, NULL AS color, ${agregados(h, f)}
      FROM tareas t JOIN tarea_etiquetas te ON te.tarea_id = t.id JOIN etiquetas e ON e.id = te.etiqueta_id WHERE ${donde(f)} GROUP BY e.id, e.nombre`;
  else
    q = sql`SELECT coalesce(t.tema,'Sin tema') AS clave, coalesce(t.tema,'Sin tema') AS nombre, NULL AS color, ${agregados(h, f)}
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
        count(*) FILTER (WHERE t.estado = 'resuelto' AND ${fechasReales(f)} AND (t.fecha_termino IS NULL OR t.fecha_cierre <= t.fecha_termino))::int AS a_tiempo,
        count(*) FILTER (WHERE t.estado = 'resuelto' AND ${fechasReales(f)})::int AS resueltas
      FROM tareas t WHERE ${donde(f)} AND t.fecha_cierre IS NOT NULL AND t.estado <> 'descartado' GROUP BY 1
    )
    SELECT to_char(coalesce(e.periodo, s.periodo), 'YYYY-MM-DD') AS periodo,
      coalesce(e.n, 0) AS entradas, coalesce(s.n, 0) AS salidas, coalesce(s.a_tiempo, 0) AS a_tiempo,
      coalesce(s.resueltas, 0) AS resueltas
    FROM e FULL OUTER JOIN s ON s.periodo = e.periodo
    ORDER BY 1`);
  return (filas as unknown as Record<string, unknown>[]).map((r) => ({
    periodo: String(r.periodo),
    entradas: Number(r.entradas),
    salidas: Number(r.salidas),
    aTiempo: Number(r.a_tiempo),
    resueltas: Number(r.resueltas),
  }));
}

const ABIERTA = sql.raw(`t.estado NOT IN ('resuelto','fallido','descartado')`);

export type Tramo = { tramo: string; n: number };

/** Pendientes actuales según cuántos días llevan desde su ingreso. */
export async function antiguedadPendientes(f: FiltroKpi): Promise<Tramo[]> {
  const h = hoy();
  const r = (await db.execute(sql`
    SELECT
      count(*) FILTER (WHERE ${h}::date - t.fecha_ingreso <= 15)::int AS a,
      count(*) FILTER (WHERE ${h}::date - t.fecha_ingreso BETWEEN 16 AND 30)::int AS b,
      count(*) FILTER (WHERE ${h}::date - t.fecha_ingreso BETWEEN 31 AND 60)::int AS c,
      count(*) FILTER (WHERE ${h}::date - t.fecha_ingreso > 60)::int AS d
    FROM tareas t WHERE ${donde(f, "t", true)} AND ${ABIERTA}`))[0] as Record<string, number>;
  return [
    { tramo: "0 a 15 días", n: Number(r.a) },
    { tramo: "16 a 30 días", n: Number(r.b) },
    { tramo: "31 a 60 días", n: Number(r.c) },
    { tramo: "Más de 60 días", n: Number(r.d) },
  ];
}

/** Pendientes atrasadas según cuántos días llevan pasadas de su fecha de término. */
export async function tramosAtraso(f: FiltroKpi): Promise<Tramo[]> {
  const h = hoy();
  const r = (await db.execute(sql`
    SELECT
      count(*) FILTER (WHERE ${h}::date - t.fecha_termino BETWEEN 1 AND 7)::int AS a,
      count(*) FILTER (WHERE ${h}::date - t.fecha_termino BETWEEN 8 AND 30)::int AS b,
      count(*) FILTER (WHERE ${h}::date - t.fecha_termino BETWEEN 31 AND 60)::int AS c,
      count(*) FILTER (WHERE ${h}::date - t.fecha_termino > 60)::int AS d
    FROM tareas t WHERE ${donde(f, "t", true)} AND ${ABIERTA} AND t.fecha_termino < ${h}`))[0] as Record<string, number>;
  return [
    { tramo: "1 a 7 días", n: Number(r.a) },
    { tramo: "8 a 30 días", n: Number(r.b) },
    { tramo: "31 a 60 días", n: Number(r.c) },
    { tramo: "Más de 60 días", n: Number(r.d) },
  ];
}

export type FilaCarga = { clave: string; nombre: string; atrasadas: number; porVencer: number; enPlazo: number; total: number };

/** Pendientes actuales de cada responsable, separadas por estado del plazo. */
export async function cargaPorResponsable(f: FiltroKpi): Promise<FilaCarga[]> {
  const h = hoy();
  const filas = await db.execute(sql`
    SELECT coalesce(u.id::text,'—') AS clave, coalesce(u.nombre,'Sin responsable') AS nombre,
      count(*) FILTER (WHERE t.fecha_termino < ${h})::int AS atrasadas,
      count(*) FILTER (WHERE t.fecha_termino BETWEEN ${h} AND ${sumarDias(h, DIAS_ALERTA)})::int AS por_vencer,
      count(*) FILTER (WHERE t.fecha_termino IS NULL OR t.fecha_termino > ${sumarDias(h, DIAS_ALERTA)})::int AS en_plazo,
      count(*)::int AS total
    FROM tareas t LEFT JOIN usuarios u ON u.id = t.responsable_id
    WHERE ${donde(f, "t", true)} AND ${ABIERTA}
    GROUP BY u.id, u.nombre ORDER BY total DESC`);
  return (filas as unknown as Record<string, unknown>[]).map((r) => ({
    clave: String(r.clave),
    nombre: String(r.nombre),
    atrasadas: Number(r.atrasadas),
    porVencer: Number(r.por_vencer),
    enPlazo: Number(r.en_plazo),
    total: Number(r.total),
  }));
}

export type Reprogramaciones = {
  tareasConsideradas: number;
  tareasReprogramadas: number;
  cambios: number;
  diasPromedio: number | null;
  top: { id: number; titulo: string; veces: number; dias: number; abierta: boolean }[];
};

/** Cuántas veces se movió la fecha de término (según el historial de cambios). */
export async function reprogramaciones(f: FiltroKpi): Promise<Reprogramaciones> {
  const base = sql`
    WITH c AS (
      SELECT h.tarea_id, (h.valor_nuevo::date - h.valor_anterior::date) AS dias
      FROM historial h JOIN tareas t ON t.id = h.tarea_id
      WHERE h.campo = 'Fecha de término' AND h.valor_anterior ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND h.valor_nuevo ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        AND ${donde(f)}
    )`;
  const [r] = (await db.execute(sql`${base}
    SELECT (SELECT count(*)::int FROM tareas t WHERE ${donde(f)}) AS consideradas,
      count(DISTINCT tarea_id)::int AS reprogramadas, count(*)::int AS cambios,
      avg(dias) FILTER (WHERE dias > 0) AS dias FROM c`)) as unknown as Record<string, unknown>[];
  const top = (await db.execute(sql`${base}
    SELECT t.id, t.titulo, count(*)::int AS veces, coalesce(sum(c.dias), 0)::int AS dias, ${ABIERTA} AS abierta
    FROM c JOIN tareas t ON t.id = c.tarea_id GROUP BY t.id ORDER BY veces DESC, dias DESC LIMIT 5`)) as unknown as Record<string, unknown>[];
  return {
    tareasConsideradas: Number(r.consideradas),
    tareasReprogramadas: Number(r.reprogramadas),
    cambios: Number(r.cambios),
    diasPromedio: r.dias == null ? null : Number(r.dias),
    top: top.map((x) => ({ id: Number(x.id), titulo: String(x.titulo), veces: Number(x.veces), dias: Number(x.dias), abierta: Boolean(x.abierta) })),
  };
}

export type TareaTrabada = { id: number; titulo: string; nudoId: number; nudo: string; dias: number; responsable: string | null };

/** Pendientes bloqueadas por una tarea nudo que sigue abierta, con los días que llevan así. */
export async function trabadasPorNudo(f: FiltroKpi): Promise<TareaTrabada[]> {
  const h = hoy();
  const filas = await db.execute(sql`
    SELECT t.id, t.titulo, n.id AS nudo_id, n.titulo AS nudo, u.nombre AS responsable,
      max(${h}::date - (d.creado_en AT TIME ZONE 'America/Santiago')::date)::int AS dias
    FROM dependencias d
    JOIN tareas t ON t.id = d.bloqueada_id
    JOIN tareas n ON n.id = d.nudo_id
    LEFT JOIN usuarios u ON u.id = t.responsable_id
    WHERE ${donde(f, "t", true)} AND ${ABIERTA} AND n.estado NOT IN ('resuelto','fallido','descartado')
    GROUP BY t.id, t.titulo, n.id, n.titulo, u.nombre
    ORDER BY dias DESC LIMIT 15`);
  return (filas as unknown as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    titulo: String(r.titulo),
    nudoId: Number(r.nudo_id),
    nudo: String(r.nudo),
    dias: Number(r.dias),
    responsable: (r.responsable as string) ?? null,
  }));
}

export type FilaContraparte = { id: number; nombre: string; pendientes: number; atrasadas: number; diasPromedio: number };

/** Pendientes que esperan algo de cada contraparte, cuántas atrasadas y cuánto llevan abiertas. */
export async function pendientesPorContraparte(f: FiltroKpi): Promise<FilaContraparte[]> {
  const h = hoy();
  const filas = await db.execute(sql`
    SELECT c.id, concat_ws(' – ', c.area, c.nombre) AS nombre,
      count(*)::int AS pendientes,
      count(*) FILTER (WHERE t.fecha_termino < ${h})::int AS atrasadas,
      avg(${h}::date - t.fecha_ingreso) AS dias
    FROM tarea_contrapartes tc
    JOIN tareas t ON t.id = tc.tarea_id
    JOIN contrapartes c ON c.id = tc.contraparte_id
    WHERE ${donde(f, "t", true)} AND ${ABIERTA}
    GROUP BY c.id ORDER BY atrasadas DESC, pendientes DESC LIMIT 10`);
  return (filas as unknown as Record<string, unknown>[]).map((r) => ({
    id: Number(r.id),
    nombre: String(r.nombre),
    pendientes: Number(r.pendientes),
    atrasadas: Number(r.atrasadas),
    diasPromedio: Number(r.dias ?? 0),
  }));
}

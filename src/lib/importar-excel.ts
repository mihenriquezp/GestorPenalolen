/**
 * Importa el Excel de tareas del equipo (formato "Tareas GESCOM") a la base de datos.
 * Hojas reconocidas: "Tareas GESCOM", "Task" (histórico), "Mesa de seguridad" y "DIDECO".
 * Se usa desde Administración → Importar Excel y desde `npm run importar -- archivo.xlsx`.
 */
import ExcelJS from "exceljs";
import { and, eq, inArray, like, notInArray } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";
import { PLAZO_DEFECTO_DIAS } from "./constantes";

type DB = PostgresJsDatabase<typeof schema>;
type Celda = ExcelJS.CellValue;

export type ResultadoImportacion = {
  tareas: number;
  porHoja: Record<string, number>;
  usuariosCreados: string[];
  contrapartesCreadas: number;
  omitidas: number;
  /** Tareas que ya existían (importadas antes) y se actualizaron en vez de duplicarse. */
  actualizadas: number;
  /** Tareas ya existentes que se dejaron igual porque alguien las modificó en la app. */
  respetadas: number;
  /** Tareas marcadas como finalizadas en la primera columna del Excel (quedan «Resuelto»). */
  finalizadas: number;
};

/**
 * Qué hacer con lo importado anteriormente desde Excel:
 * - "actualizar": reconoce las tareas ya importadas (misma hoja, título, tema y vencimiento) y las actualiza
 *   en vez de duplicarlas; solo agrega las nuevas.
 * - "reemplazar": borra todo lo importado antes desde Excel y lo vuelve a cargar.
 * - "agregar": carga todo como nuevo (puede duplicar).
 */
export type ModoImportacion = "actualizar" | "reemplazar" | "agregar";

function texto(v: Celda): string | null {
  if (v == null) return null;
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("").trim() || null;
    if ("text" in v) return String(v.text).trim() || null;
    if ("result" in v) return texto(v.result as Celda);
  }
  return null;
}

function fecha(v: Celda): string | null {
  const f = fechaCruda(v);
  if (!f || isNaN(Date.parse(f + "T12:00:00Z"))) return null;
  const anio = Number(f.slice(0, 4));
  return anio >= 2000 && anio <= 2100 ? f : null;
}

function fechaCruda(v: Celda): string | null {
  if (v instanceof Date && !isNaN(+v)) return v.toISOString().slice(0, 10);
  if (typeof v === "object" && v && "result" in v) return fechaCruda(v.result as Celda);
  const s = texto(v);
  const m = s?.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

function booleano(v: Celda): boolean {
  if (typeof v === "boolean") return v;
  const s = texto(v)?.toLowerCase();
  return s === "true" || s === "verdadero" || s === "x" || s === "1" || s === "sí" || s === "si";
}

function sumar(f: string, d: number) {
  const x = new Date(f + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + d);
  return x.toISOString().slice(0, 10);
}

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .trim();

/** Busca índices de columnas por nombre de encabezado (sin tildes ni mayúsculas). */
function columnas(fila: ExcelJS.Row): Record<string, number> {
  const r: Record<string, number> = {};
  fila.eachCell({ includeEmpty: false }, (c, i) => {
    const t = texto(c.value);
    if (t) r[normal(t)] = i;
  });
  return r;
}

function filaEncabezado(hoja: ExcelJS.Worksheet, debeTener: string): number {
  for (let i = 1; i <= Math.min(10, hoja.rowCount); i++) {
    if (columnas(hoja.getRow(i))[normal(debeTener)]) return i;
  }
  return 0;
}

/** Solo para filas NO marcadas como finalizadas: textos que indican que la tarea se cerró sin hacerse. */
const CERRADO_ANULADO = /^(no se realiza|no fue necesario|no ser[aá] necesario|no se realizar[aá]|no aplica|no es prioritario|tema muri[oó]|no se dar[aá]|no vamos|no se asiste|no lo solicitan|no se contestar[aá]|no se visitar[aá]|no se revisar[aá]|no se ingresa|no se confirm[oó])/i;
const CERRADO_FALLIDO = /(perdimos oportunidad|no se logr[oó]|no se logra)/i;

export async function importarExcel(db: DB, contenido: ArrayBuffer | Buffer, opciones: { modo?: ModoImportacion; reemplazar?: boolean; creadoPorId?: number | null; responsablePorDefecto?: number | null } = {}): Promise<ResultadoImportacion> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido as ArrayBuffer);

  const res: ResultadoImportacion = { tareas: 0, porHoja: {}, usuariosCreados: [], contrapartesCreadas: 0, omitidas: 0, actualizadas: 0, respetadas: 0, finalizadas: 0 };
  const modo: ModoImportacion = opciones.modo ?? (opciones.reemplazar ? "reemplazar" : "agregar");

  if (modo === "reemplazar") {
    await db.delete(schema.tareas).where(like(schema.tareas.origen, "Excel:%"));
  }

  const barrios = await db.select().from(schema.barrios);
  const tipos = await db.select().from(schema.tiposTarea);
  const tipoId = (n: string) => tipos.find((t) => t.nombre === n)?.id ?? null;
  const hoyStr = new Date().toISOString().slice(0, 10);

  function buscarBarrio(valor: string | null): { barrioId: number | null; resto: string[] } {
    if (!valor) return { barrioId: null, resto: [] };
    const partes = valor.split(/[\/,;]|\by\b/).map((p) => p.trim()).filter(Boolean);
    let barrioId: number | null = null;
    const resto: string[] = [];
    for (const p of partes) {
      const n = normal(p);
      const b = barrios.find((b) => normal(b.codigo) === n || normal(b.nombre) === n || b.alias.some((a) => normal(a) === n));
      if (b && !barrioId) barrioId = b.id;
      else if (!b && !["TODOS", "TODAS"].includes(n)) resto.push(p);
    }
    return { barrioId, resto };
  }

  const cacheUsuarios = new Map<string, number>();
  for (const u of await db.select().from(schema.usuarios)) cacheUsuarios.set(normal(u.nombre), u.id);
  async function usuarioPorNombre(nombre: string | null): Promise<number | null> {
    if (!nombre) return null;
    const limpio = nombre.split("/")[0].trim();
    const k = normal(limpio);
    if (!k) return null;
    if (cacheUsuarios.has(k)) return cacheUsuarios.get(k)!;
    const [u] = await db.insert(schema.usuarios).values({ nombre: limpio, rol: "gestor", estado: "sin_cuenta" }).returning();
    cacheUsuarios.set(k, u.id);
    res.usuariosCreados.push(limpio);
    return u.id;
  }

  const cacheCp = new Map<string, number>();
  for (const c of await db.select().from(schema.contrapartes)) cacheCp.set(normal(c.area + "|" + (c.nombre ?? "")), c.id);
  async function contraparte(area: string, nombre: string | null = null): Promise<number> {
    const k = normal(area + "|" + (nombre ?? ""));
    if (cacheCp.has(k)) return cacheCp.get(k)!;
    const [c] = await db.insert(schema.contrapartes).values({ area, nombre }).returning();
    cacheCp.set(k, c.id);
    res.contrapartesCreadas++;
    return c.id;
  }

  type Nueva = {
    hoja: string;
    fila: number;
    datos: Omit<typeof schema.tareas.$inferInsert, "origen">;
    nota?: string | null;
    contrapartes?: { area: string; nombre?: string | null }[];
  };
  const nuevas: Nueva[] = [];

  // --- Hojas con formato "Tareas GESCOM" (actual) y "Task" (histórico) ---
  for (const nombreHoja of ["Tareas GESCOM", "Task"]) {
    const hoja = libro.getWorksheet(nombreHoja);
    if (!hoja) continue;
    const fe = filaEncabezado(hoja, "Tarea");
    if (!fe) continue;
    const col = columnas(hoja.getRow(fe));
    const c = (k: string) => col[normal(k)];
    // La primera columna (encabezado «Check» o «Listo») es una casilla VERDADERO/FALSO: verdadero = finalizada.
    const colListo = col["LISTO"] ?? col["CHECK"] ?? 1;
    for (let i = fe + 1; i <= hoja.rowCount; i++) {
      const r = hoja.getRow(i);
      const v = (k: string) => (c(k) ? r.getCell(c(k)).value : null);
      const tarea = texto(v("Tarea"));
      const tema = texto(v("Tema"));
      if (!tarea && !tema) continue;
      const listo = booleano(r.getCell(colListo).value);
      const estadoTxt = texto(v("Estado"));
      const venc = fecha(v("Fecha de Vencimiento"));
      const { barrioId, resto } = buscarBarrio(texto(v("Revisar")));
      const esMesa = booleano(v("Mesa Seguridad"));
      let estado: schema.EstadoTarea;
      if (listo) estado = "resuelto"; // casilla marcada = finalizada con éxito
      else if (estadoTxt && CERRADO_ANULADO.test(estadoTxt)) estado = "anulado";
      else if (estadoTxt && CERRADO_FALLIDO.test(estadoTxt)) estado = "fallido";
      else if (/^(terminad|listo|realizad)/i.test(estadoTxt ?? "")) estado = "resuelto";
      else if (estadoTxt && !/^no iniciad/i.test(estadoTxt)) estado = "en_gestion_interna";
      else estado = "no_iniciado";
      if (listo) res.finalizadas++;
      const cerrado = ["resuelto", "fallido", "anulado"].includes(estado);
      const ingreso = venc ? sumar(venc, -PLAZO_DEFECTO_DIAS) : hoyStr;
      const temaValido = tema && isNaN(Number(tema)) ? tema : null;
      const cps: { area: string; nombre?: string | null }[] = resto.map((p) => ({ area: "Interno", nombre: p }));
      const asociados = texto(v("Asociados"));
      if (asociados) for (const a of asociados.split(/[\/,]/).map((x) => x.trim()).filter(Boolean)) cps.push({ area: a });
      nuevas.push({
        hoja: nombreHoja,
        fila: i,
        datos: {
          titulo: (tarea ?? temaValido ?? "Sin título").slice(0, 300),
          tema: temaValido,
          descripcion: texto(v("Descripción")),
          tipoId: tipoId(esMesa ? "Mesa de seguridad" : "GESCOM"),
          estado,
          importancia: "media",
          barrioId,
          responsableId: (await usuarioPorNombre(texto(v("Gestor a cargo")))) ?? opciones.responsablePorDefecto ?? null,
          fechaIngreso: ingreso,
          fechaTermino: venc,
          // El Excel no registra la fecha real de cierre: se usa la de vencimiento como aproximación.
          fechaCierre: cerrado ? (venc && venc <= hoyStr ? venc : hoyStr) : null,
          resultado: cerrado ? estadoTxt : null,
          creadoPorId: opciones.creadoPorId ?? null,
        },
        // El estado descriptivo del Excel (texto libre) queda siempre como nota de la tarea.
        nota: estadoTxt,
        contrapartes: cps,
      });
    }
  }

  // --- Mesa de seguridad ---
  const mesa = libro.getWorksheet("Mesa de seguridad");
  if (mesa) {
    const fe = filaEncabezado(mesa, "Tema") || 1;
    const col = columnas(mesa.getRow(fe));
    for (let i = fe + 1; i <= mesa.rowCount; i++) {
      const r = mesa.getRow(i);
      const v = (k: string) => (col[normal(k)] ? r.getCell(col[normal(k)]).value : null);
      const tema = texto(v("Tema"));
      if (!tema) continue;
      const f = fecha(v("Fecha")) ?? hoyStr;
      const accion = texto(v("Acción"));
      const desc = [accion, texto(v("Descripción"))].filter(Boolean).join("\n\n");
      nuevas.push({
        hoja: "Mesa de seguridad",
        fila: i,
        datos: {
          titulo: tema,
          tema,
          descripcion: desc || null,
          tipoId: tipoId("Mesa de seguridad"),
          estado: "en_gestion_interna",
          importancia: "alta",
          barrioId: buscarBarrio(texto(v("Sector"))).barrioId,
          direccion: texto(v("Dirección")),
          fechaIngreso: f,
          fechaTermino: sumar(f, PLAZO_DEFECTO_DIAS),
          creadoPorId: opciones.creadoPorId ?? null,
        },
        nota: texto(v("Columna 1")),
      });
    }
  }

  // --- DIDECO ---
  const dideco = libro.getWorksheet("DIDECO");
  if (dideco) {
    const fe = filaEncabezado(dideco, "Tema") || 1;
    const col = columnas(dideco.getRow(fe));
    for (let i = fe + 1; i <= dideco.rowCount; i++) {
      const r = dideco.getRow(i);
      const v = (k: string) => (col[normal(k)] ? r.getCell(col[normal(k)]).value : null);
      const tema = texto(v("Tema"));
      if (!tema) continue;
      const f = fecha(v("Fecha")) ?? hoyStr;
      const estadoTxt = texto(v("Estado"));
      nuevas.push({
        hoja: "DIDECO",
        fila: i,
        datos: {
          titulo: tema,
          tema,
          descripcion: texto(v("Acción")),
          tipoId: tipoId("DIDECO"),
          estado: estadoTxt ? "espera_contraparte" : "no_iniciado",
          importancia: "media",
          fechaIngreso: f,
          fechaTermino: sumar(f, PLAZO_DEFECTO_DIAS),
          creadoPorId: opciones.creadoPorId ?? null,
        },
        nota: estadoTxt,
        contrapartes: [{ area: "DIDECO" }],
      });
    }
  }

  // --- Modo "actualizar": reconoce lo ya importado para no duplicarlo ---
  const clave = (hoja: string, d: Nueva["datos"]) => [hoja, normal(d.titulo ?? ""), normal(d.tema ?? ""), d.fechaTermino ?? ""].join("|");
  const porInsertar: Nueva[] = [];
  if (modo === "actualizar") {
    const existentes = await db
      .select({ id: schema.tareas.id, origen: schema.tareas.origen, titulo: schema.tareas.titulo, tema: schema.tareas.tema, fechaTermino: schema.tareas.fechaTermino, estado: schema.tareas.estado, responsableId: schema.tareas.responsableId })
      .from(schema.tareas)
      .where(like(schema.tareas.origen, "Excel:%"));
    // Tareas que alguien ya tocó en la app (historial distinto de la creación): no se les cambia el estado.
    const tocadas = new Set(
      existentes.length
        ? (await db.selectDistinct({ id: schema.historial.tareaId }).from(schema.historial).where(and(inArray(schema.historial.tareaId, existentes.map((e) => e.id)), notInArray(schema.historial.campo, ["Creación", "Reimportación"])))).map((h) => h.id)
        : [],
    );
    const textosNotas = new Set(
      existentes.length
        ? (await db.select({ t: schema.notas.tareaId, x: schema.notas.texto }).from(schema.notas).where(inArray(schema.notas.tareaId, existentes.map((e) => e.id)))).map((n) => `${n.t}|${n.x}`)
        : [],
    );
    const indice = new Map<string, typeof existentes>();
    for (const e of existentes) {
      const hoja = e.origen!.replace(/^Excel: /, "").replace(/, fila \d+$/, "");
      const k = clave(hoja, e);
      indice.set(k, [...(indice.get(k) ?? []), e]);
    }
    const autor = opciones.creadoPorId ?? null;
    for (const n of nuevas) {
      const lista = indice.get(clave(n.hoja, n.datos));
      const e = lista?.shift();
      if (!e) {
        porInsertar.push(n);
        continue;
      }
      if (tocadas.has(e.id)) {
        res.respetadas++;
      } else {
        const cambios: Partial<typeof schema.tareas.$inferInsert> = {
          estado: n.datos.estado,
          fechaCierre: n.datos.fechaCierre ?? null,
          resultado: n.datos.resultado ?? null,
          descripcion: n.datos.descripcion ?? null,
          origen: `Excel: ${n.hoja}, fila ${n.fila}`,
          actualizadoEn: new Date(),
        };
        if (!e.responsableId && n.datos.responsableId) cambios.responsableId = n.datos.responsableId;
        await db.update(schema.tareas).set(cambios).where(eq(schema.tareas.id, e.id));
        if (e.estado !== n.datos.estado) {
          await db.insert(schema.historial).values({ tareaId: e.id, usuarioId: autor, campo: "Reimportación", valorAnterior: e.estado, valorNuevo: n.datos.estado });
        }
      }
      if (n.nota && !textosNotas.has(`${e.id}|${n.nota}`)) {
        await db.insert(schema.notas).values({ tareaId: e.id, autorId: autor, texto: n.nota });
      }
      res.actualizadas++;
      res.porHoja[n.hoja] = (res.porHoja[n.hoja] ?? 0) + 1;
    }
  } else {
    porInsertar.push(...nuevas);
  }

  // Contrapartes primero (pocas), luego tareas en bloques para que sea rápido.
  const cpIds = new Map<Nueva, number[]>();
  for (const n of porInsertar) {
    const ids: number[] = [];
    for (const cp of n.contrapartes ?? []) ids.push(await contraparte(cp.area, cp.nombre ?? null));
    cpIds.set(n, [...new Set(ids)]);
  }
  for (let i = 0; i < porInsertar.length; i += 200) {
    const bloque = porInsertar.slice(i, i + 200);
    const ids = await db
      .insert(schema.tareas)
      .values(bloque.map((n) => ({ ...n.datos, origen: `Excel: ${n.hoja}, fila ${n.fila}` })))
      .returning({ id: schema.tareas.id });
    const autor = opciones.creadoPorId ?? null;
    const notas = bloque.flatMap((n, j) => (n.nota ? [{ tareaId: ids[j].id, autorId: autor, texto: n.nota }] : []));
    const vinculos = bloque.flatMap((n, j) => (cpIds.get(n) ?? []).map((contraparteId) => ({ tareaId: ids[j].id, contraparteId })));
    const hist = bloque.map((n, j) => ({
      tareaId: ids[j].id,
      usuarioId: autor,
      campo: "Creación",
      valorNuevo: `Importada desde Excel (${n.hoja}, fila ${n.fila})`,
    }));
    if (notas.length) await db.insert(schema.notas).values(notas);
    if (vinculos.length) await db.insert(schema.tareaContrapartes).values(vinculos).onConflictDoNothing();
    await db.insert(schema.historial).values(hist);
    res.tareas += bloque.length;
    for (const n of bloque) res.porHoja[n.hoja] = (res.porHoja[n.hoja] ?? 0) + 1;
  }
  return res;
}

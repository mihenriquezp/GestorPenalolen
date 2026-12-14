/**
 * Importa el Excel de tareas del equipo (formato "Tareas GESCOM") a la base de datos.
 * Como tareas solo se lee la PRIMERA hoja del libro (formato "Tareas GESCOM"). La hoja «Mesa de seguridad»
 * se carga aparte, en su propia sección (ver importar-mesa.ts). DIDECO, Task, etc. se ignoran.
 * Se usa desde Administración → Importar Excel y desde `npm run importar -- archivo.xlsx`.
 */
import ExcelJS from "exceljs";
import { and, eq, inArray, like, notInArray, notLike } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";
import { PLAZO_DEFECTO_DIAS, SIGLAS_SIN_MACROSECTOR } from "./constantes";
import { importarMesaSeguridad, type ResultadoMesa } from "./importar-mesa";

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
  /** Nombre de la hoja que se leyó (la primera del libro). */
  hojaLeida: string;
  /** Tareas importadas antes desde otras hojas que se eliminaron (opción «limpiarOtrasHojas»). */
  eliminadasOtrasHojas: number;
  /** Tareas marcadas como finalizadas en la primera columna del Excel (quedan «Resuelto»). */
  finalizadas: number;
  /** Resultado de la hoja «Mesa de seguridad» (sección aparte), si se pidió cargarla. */
  mesa: ResultadoMesa | null;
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

export async function importarExcel(db: DB, contenido: ArrayBuffer | Buffer, opciones: { modo?: ModoImportacion; reemplazar?: boolean; limpiarOtrasHojas?: boolean; mesaSeguridad?: boolean; creadoPorId?: number | null; responsablePorDefecto?: number | null } = {}): Promise<ResultadoImportacion> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(contenido as ArrayBuffer);

  const res: ResultadoImportacion = { tareas: 0, porHoja: {}, usuariosCreados: [], contrapartesCreadas: 0, omitidas: 0, actualizadas: 0, respetadas: 0, finalizadas: 0, hojaLeida: "", eliminadasOtrasHojas: 0, mesa: null };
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
      else if (!b && !["TODOS", "TODAS", ...SIGLAS_SIN_MACROSECTOR.map(normal)].includes(n)) resto.push(p);
    }
    return { barrioId, resto };
  }

  const cacheUsuarios = new Map<string, number>();
  // Se reconoce a cada persona por su nombre y por sus otros nombres (alias), p. ej. «Santi» = «Santiago Vargas».
  // Primero los alias y luego los nombres, para que un nombre exacto siempre gane.
  const todosUsuarios = await db.select().from(schema.usuarios);
  for (const u of todosUsuarios) for (const a of u.alias) if (normal(a)) cacheUsuarios.set(normal(a), u.id);
  for (const u of todosUsuarios) cacheUsuarios.set(normal(u.nombre), u.id);
  // Persona del equipo con «otros nombres» → su nombre principal (para no repetirla en Contrapartes).
  const nombrePrincipal = new Map<string, string>();
  for (const u of todosUsuarios) if (u.alias.length) for (const n of [u.nombre, ...u.alias]) nombrePrincipal.set(normal(n), u.nombre);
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
    const persona = nombrePrincipal.get(normal(nombre ?? area));
    if (persona) {
      area = "Interno";
      nombre = persona;
    }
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

  // --- Solo la primera hoja (formato "Tareas GESCOM") ---
  const primera = libro.worksheets[0];
  if (!primera) throw new Error("El Excel no tiene hojas.");
  res.hojaLeida = primera.name;
  if (opciones.limpiarOtrasHojas) {
    // Borra lo importado antes desde otras hojas (Task, Mesa de seguridad, DIDECO…): ya no se consideran tareas.
    const borradas = await db
      .delete(schema.tareas)
      .where(and(like(schema.tareas.origen, "Excel:%"), notLike(schema.tareas.origen, `Excel: ${primera.name}, fila %`)))
      .returning({ id: schema.tareas.id });
    res.eliminadasOtrasHojas = borradas.length;
  }
  for (const hoja of [primera]) {
    const nombreHoja = hoja.name;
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
      // Casilla marcada = finalizada con éxito (Resuelto); el resto queda Pendiente.
      const estado: schema.EstadoTarea = listo ? "resuelto" : "pendiente";
      if (listo) res.finalizadas++;
      const cerrado = estado === "resuelto";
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
  if (opciones.mesaSeguridad) {
    res.mesa = await importarMesaSeguridad(db, libro, { modo, creadoPorId: opciones.creadoPorId });
  }
  return res;
}

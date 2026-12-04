/**
 * Importa la hoja «Mesa de seguridad» del Excel del equipo a su propia tabla (no son tareas).
 * Columnas esperadas: Fecha, Tema, Acción, Sector, Dirección, Descripción y una columna de
 * seguimiento sin nombre («Columna 1» u otro encabezado distinto de los anteriores).
 */
import ExcelJS from "exceljs";
import { eq, like } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";
import type { ModoImportacion } from "./importar-excel";

type DB = PostgresJsDatabase<typeof schema>;
type Celda = ExcelJS.CellValue;

export type ResultadoMesa = {
  /** Nombre de la hoja leída, o null si el Excel no tiene hoja «Mesa de seguridad». */
  hoja: string | null;
  nuevos: number;
  actualizados: number;
  /** Ya modificados en la app: se dejaron igual. */
  respetados: number;
};

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

function texto(v: Celda): string | null {
  if (v == null) return null;
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((r) => r.text).join("").trim() || null;
    if ("hyperlink" in v && typeof v.hyperlink === "string") return (typeof v.text === "string" ? v.text : v.hyperlink).trim() || null;
    if ("text" in v) return String(v.text).trim() || null;
    if ("result" in v) return texto(v.result as Celda);
  }
  return null;
}

function fecha(v: Celda): string | null {
  if (v instanceof Date && !isNaN(+v)) {
    const f = v.toISOString().slice(0, 10);
    const a = Number(f.slice(0, 4));
    return a >= 2000 && a <= 2100 ? f : null;
  }
  if (typeof v === "object" && v && "result" in v) return fecha(v.result as Celda);
  const m = texto(v)?.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}

/** Busca la hoja «Mesa de seguridad» por nombre (sin tildes ni mayúsculas). */
export function hojaMesa(libro: ExcelJS.Workbook): ExcelJS.Worksheet | undefined {
  return libro.worksheets.find((h) => normal(h.name).startsWith("MESA DE SEGURIDAD")) ?? libro.worksheets.find((h) => normal(h.name).includes("MESA"));
}

const CONOCIDAS = ["FECHA", "TEMA", "ACCION", "SECTOR", "DIRECCION", "DESCRIPCION"];

export async function importarMesaSeguridad(
  db: DB,
  libro: ExcelJS.Workbook,
  opciones: { modo: ModoImportacion; creadoPorId?: number | null },
): Promise<ResultadoMesa> {
  const res: ResultadoMesa = { hoja: null, nuevos: 0, actualizados: 0, respetados: 0 };
  const hoja = hojaMesa(libro);
  if (!hoja) return res;
  res.hoja = hoja.name;

  // Fila de encabezados: la primera (de las 10 primeras) que tenga «Tema».
  let fe = 0;
  const col: Record<string, number> = {};
  for (let i = 1; i <= Math.min(10, hoja.rowCount) && !fe; i++) {
    hoja.getRow(i).eachCell({ includeEmpty: false }, (c, n) => {
      const t = texto(c.value);
      if (t) col[normal(t)] = n;
    });
    if (col["TEMA"]) fe = i;
    else for (const k of Object.keys(col)) delete col[k];
  }
  if (!fe) return res;
  // La columna de seguimiento no tiene un nombre fijo: es la primera con encabezado que no sea una de las conocidas.
  const colSeguimiento =
    col["SEGUIMIENTO"] ?? col["COLUMNA 1"] ?? Object.entries(col).find(([k]) => !CONOCIDAS.includes(k))?.[1];

  const barrios = await db.select().from(schema.barrios);
  const buscarBarrio = (s: string | null) => {
    if (!s) return null;
    const n = normal(s);
    return barrios.find((b) => normal(b.codigo) === n || normal(b.nombre) === n || b.alias.some((a) => normal(a) === n))?.id ?? null;
  };

  type Fila = Omit<typeof schema.mesaSeguridad.$inferInsert, "id">;
  const filas: Fila[] = [];
  for (let i = fe + 1; i <= hoja.rowCount; i++) {
    const r = hoja.getRow(i);
    const v = (n: number | undefined) => (n ? r.getCell(n).value : null);
    const tema = texto(v(col["TEMA"]));
    const accion = texto(v(col["ACCION"]));
    if (!tema && !accion) continue;
    const sectorTxt = texto(v(col["SECTOR"]));
    const barrioId = buscarBarrio(sectorTxt);
    filas.push({
      fecha: fecha(v(col["FECHA"])),
      tema: (tema ?? accion ?? "Sin tema").slice(0, 300),
      accion,
      barrioId,
      sector: barrioId ? null : sectorTxt,
      direccion: texto(v(col["DIRECCION"])),
      descripcion: texto(v(col["DESCRIPCION"])),
      seguimiento: texto(v(colSeguimiento)),
      origen: `Excel: ${hoja.name}, fila ${i}`,
      creadoPorId: opciones.creadoPorId ?? null,
    });
  }

  if (opciones.modo === "reemplazar") {
    await db.delete(schema.mesaSeguridad).where(like(schema.mesaSeguridad.origen, "Excel:%"));
  }

  let porInsertar = filas;
  if (opciones.modo === "actualizar") {
    // Se reconoce lo ya importado por fecha + tema.
    const clave = (f: { fecha?: string | null; tema: string }) => `${f.fecha ?? ""}|${normal(f.tema)}`;
    const existentes = await db.select().from(schema.mesaSeguridad).where(like(schema.mesaSeguridad.origen, "Excel:%"));
    const indice = new Map<string, typeof existentes>();
    for (const e of existentes) indice.set(clave(e), [...(indice.get(clave(e)) ?? []), e]);
    porInsertar = [];
    for (const f of filas) {
      const e = indice.get(clave(f))?.shift();
      if (!e) {
        porInsertar.push(f);
        continue;
      }
      if (e.editado) {
        res.respetados++;
        continue;
      }
      await db
        .update(schema.mesaSeguridad)
        .set({
          accion: f.accion,
          barrioId: f.barrioId,
          sector: f.sector,
          direccion: f.direccion,
          descripcion: f.descripcion,
          seguimiento: f.seguimiento,
          origen: f.origen,
          actualizadoEn: new Date(),
        })
        .where(eq(schema.mesaSeguridad.id, e.id));
      res.actualizados++;
    }
  }
  if (porInsertar.length) await db.insert(schema.mesaSeguridad).values(porInsertar);
  res.nuevos = porInsertar.length;
  return res;
}

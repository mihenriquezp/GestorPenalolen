import "server-only";
import { and, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { barrios, tareas } from "@/db/schema";
import { eq } from "drizzle-orm";

type Geometria = { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };

/** Saca los polígonos de un GeoJSON (FeatureCollection, Feature o geometría suelta). */
export function extraerPoligonos(geo: unknown, campoNombre: string | null): { nombre: string; geometria: Geometria }[] {
  const out: { nombre: string; geometria: Geometria }[] = [];
  const g = geo as { type?: string; features?: unknown[]; geometry?: unknown; properties?: Record<string, unknown> };
  const features = g?.type === "FeatureCollection" ? (g.features ?? []) : g?.type === "Feature" ? [g] : [{ type: "Feature", geometry: g, properties: {} }];
  const candidatos = ["nombre", "NOMBRE", "name", "Name", "NAME", "barrio", "BARRIO", "Barrio", "macrosector", "MACROSECTOR", "Macrosector", "sector", "SECTOR", "Sector", "codigo", "CODIGO"];
  features.forEach((f, i) => {
    const ft = f as { geometry?: Geometria; properties?: Record<string, unknown> };
    if (!ft.geometry || (ft.geometry.type !== "Polygon" && ft.geometry.type !== "MultiPolygon")) return;
    const props = ft.properties ?? {};
    const clave = campoNombre && props[campoNombre] != null ? campoNombre : candidatos.find((c) => props[c] != null);
    out.push({ nombre: clave ? String(props[clave]) : `Polígono ${i + 1}`, geometria: ft.geometry });
  });
  return out;
}

function dentroAnillo(lng: number, lat: number, anillo: number[][]) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

export function puntoEnGeometria(lat: number, lng: number, g: Geometria): boolean {
  const polis = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  return polis.some((p) => dentroAnillo(lng, lat, p[0]) && !p.slice(1).some((hueco) => dentroAnillo(lng, lat, hueco)));
}

/** Asigna macrosector a las tareas que tienen punto en el mapa pero no macrosector. */
export async function asignarBarriosPorPunto(): Promise<number> {
  const bs = (await db.select().from(barrios)).filter((b) => b.geometria);
  if (!bs.length) return 0;
  const sinBarrio = await db
    .select({ id: tareas.id, lat: tareas.lat, lng: tareas.lng })
    .from(tareas)
    .where(and(isNull(tareas.barrioId), isNotNull(tareas.lat), isNotNull(tareas.lng)));
  let n = 0;
  for (const t of sinBarrio) {
    const b = bs.find((b) => puntoEnGeometria(t.lat!, t.lng!, b.geometria as Geometria));
    if (b) {
      await db.update(tareas).set({ barrioId: b.id }).where(eq(tareas.id, t.id));
      n++;
    }
  }
  return n;
}

export async function barrioDePunto(lat: number, lng: number): Promise<number | null> {
  const bs = (await db.select().from(barrios)).filter((b) => b.geometria);
  return bs.find((b) => puntoEnGeometria(lat, lng, b.geometria as Geometria))?.id ?? null;
}

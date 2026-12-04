import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { barrios } from "@/db/schema";
import { BarraFiltros } from "@/components/BarraFiltros";
import { Encabezado } from "@/components/Encabezado";
import { ListaTareas } from "@/components/ListaTareas";
import { MapaTareas } from "@/components/mapa";
import { requerirUsuario } from "@/lib/auth";
import { semaforo } from "@/lib/fechas";
import { catalogos, listarTareas, ORDENES, type Filtros } from "@/lib/tareas";

export const dynamic = "force-dynamic";

const COLOR_SEMAFORO = { vencida: "#dc2626", por_vencer: "#f59e0b", en_plazo: "#16a34a", sin_plazo: "#64748b", cerrada: "#94a3b8" };

export default async function Barrio({ params, searchParams }: { params: Promise<{ codigo: string }>; searchParams: Promise<Filtros> }) {
  const u = await requerirUsuario();
  const { codigo } = await params;
  const f = await searchParams;
  const b = codigo === "sin" ? null : (await db.select().from(barrios).where(eq(barrios.codigo, codigo)))[0];
  if (codigo !== "sin" && !b) notFound();
  const [filas, cat] = await Promise.all([listarTareas({ ...f, barrio: codigo }, u.id), catalogos()]);
  const puntos = filas
    .filter((t) => t.lat != null && t.lng != null)
    .map((t) => ({ id: t.id, titulo: t.titulo, lat: t.lat!, lng: t.lng!, color: COLOR_SEMAFORO[semaforo(t)], detalle: t.direccion ?? "" }));
  return (
    <>
      <div className="mb-2 text-sm"><Link href="/barrios" className="enlace">← Todos los barrios</Link></div>
      <Encabezado titulo={b?.nombre ?? "Sin barrio / toda la comuna"} bajada={`${filas.length} tarea(s)`}>
        <Link href="/tareas/nueva" className="btn-primario">+ Nueva tarea</Link>
      </Encabezado>
      {(b?.geometria || puntos.length > 0) && (
        <div className="mb-4">
          <MapaTareas alto="h-72" puntos={puntos} barrios={b?.geometria ? [{ codigo: b.codigo, nombre: b.nombre, color: b.color, geometria: b.geometria }] : []} />
        </div>
      )}
      <Suspense>
        <BarraFiltros barrios={cat.barrios} tipos={cat.tipos} usuarios={cat.usuarios} etiquetas={cat.etiquetas} ordenes={ORDENES} ocultar={["barrio"]} />
      </Suspense>
      <div className="tarjeta overflow-hidden"><ListaTareas tareas={filas} /></div>
    </>
  );
}

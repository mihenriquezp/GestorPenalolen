import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { barrios } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { ResumenTareas } from "@/components/ResumenTareas";
import { MapaTareas } from "@/components/mapa";
import { requerirUsuario } from "@/lib/auth";
import { semaforo } from "@/lib/fechas";
import { listarTareas } from "@/lib/tareas";

export const dynamic = "force-dynamic";

const COLOR_SEMAFORO = { vencida: "#dc2626", por_vencer: "#f59e0b", en_plazo: "#16a34a", sin_plazo: "#64748b", cerrada: "#94a3b8" };

export default async function Macrosector({ params }: { params: Promise<{ codigo: string }> }) {
  const u = await requerirUsuario();
  const { codigo } = await params;
  const b = codigo === "sin" ? null : (await db.select().from(barrios).where(eq(barrios.codigo, codigo)))[0];
  if (codigo !== "sin" && !b) notFound();
  // Mapa: tareas abiertas con punto en el mapa.
  const abiertas = await listarTareas({ barrio: codigo, subtareas: "si" }, u.id);
  const puntos = abiertas
    .filter((t) => t.lat != null && t.lng != null)
    .map((t) => ({ id: t.id, titulo: t.titulo, lat: t.lat!, lng: t.lng!, color: COLOR_SEMAFORO[semaforo(t)], detalle: t.direccion ?? "" }));
  return (
    <>
      <div className="mb-2 text-sm"><Link href="/macrosectores" className="enlace">← Todos los macrosectores</Link></div>
      <Encabezado
        titulo={
          <span className="flex items-center gap-2">
            {b && <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: b.color }} />}
            {b?.nombre ?? "Sin macrosector"}
          </span>
        }
        bajada={<>Lo más urgente primero. <Link href={`/tareas?barrio=${codigo}&estado=todas`} className="enlace">Ver todas sus tareas</Link></>}
      >
        <Link href="/tareas/nueva" className="btn-nueva">+ Nueva tarea</Link>
      </Encabezado>
      <ResumenTareas usuarioId={u.id} macrosector={codigo} />
      {(b?.geometria || puntos.length > 0) && (
        <div className="mt-4">
          <MapaTareas alto="h-72" puntos={puntos} barrios={b?.geometria ? [{ codigo: b.codigo, nombre: b.nombre, color: b.color, geometria: b.geometria }] : []} />
        </div>
      )}
    </>
  );
}

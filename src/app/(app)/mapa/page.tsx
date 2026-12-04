import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { MapaTareas } from "@/components/mapa";
import { requerirUsuario } from "@/lib/auth";
import { semaforo } from "@/lib/fechas";
import { catalogos, listarTareas } from "@/lib/tareas";

export const dynamic = "force-dynamic";

const COLOR = { vencida: "#dc2626", por_vencer: "#f59e0b", en_plazo: "#16a34a", sin_plazo: "#64748b", cerrada: "#94a3b8" };
const LEYENDA = [
  ["vencida", "Plazo vencido"],
  ["por_vencer", "Por vencer"],
  ["en_plazo", "En plazo"],
  ["sin_plazo", "Sin plazo"],
  ["cerrada", "Cerrada"],
] as const;

export default async function Mapa({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const u = await requerirUsuario();
  const { estado = "abiertas" } = await searchParams;
  const [filas, cat] = await Promise.all([listarTareas({ estado, subtareas: "si" }, u.id, 3000), catalogos()]);
  const conPunto = filas.filter((t) => t.lat != null && t.lng != null);
  const sinPunto = filas.length - conPunto.length;
  return (
    <>
      <Encabezado titulo="Mapa de tareas" bajada={`${conPunto.length} tarea(s) georreferenciadas · ${sinPunto} sin punto en el mapa`}>
        {[["abiertas", "Abiertas"], ["todas", "Todas"], ["cerradas", "Cerradas"]].map(([v, t]) => (
          <Link key={v} href={`?estado=${v}`} className={v === estado ? "btn-primario" : "btn-secundario"}>{t}</Link>
        ))}
      </Encabezado>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-600">
        {LEYENDA.map(([k, t]) => (
          <span key={k} className="flex items-center gap-1"><span className="h-3 w-3 rounded-full border border-white shadow" style={{ background: COLOR[k] }} />{t}</span>
        ))}
      </div>
      <MapaTareas
        alto="h-[70vh]"
        puntos={conPunto.map((t) => ({
          id: t.id,
          titulo: t.titulo,
          lat: t.lat!,
          lng: t.lng!,
          color: COLOR[semaforo(t)],
          detalle: [t.barrioNombre, t.direccion, t.responsableNombre].filter(Boolean).join(" · "),
        }))}
        barrios={cat.barrios.map((b) => ({ codigo: b.codigo, nombre: b.nombre, color: b.color, geometria: b.geometria }))}
      />
      <p className="mt-3 text-xs text-slate-500">Para que una tarea aparezca, márcala en el mapa al crearla o editarla.</p>
    </>
  );
}

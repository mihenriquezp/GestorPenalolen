import Link from "next/link";
import type { FilaTarea } from "@/lib/tareas";
import { formatoFecha } from "@/lib/fechas";
import { ChipPlazo, InsigniaBarrio, InsigniaEstado, InsigniaImportancia, PuntoTipo } from "./Insignias";

export function ListaTareas({ tareas, vacio = "No hay tareas para mostrar." }: { tareas: FilaTarea[]; vacio?: string }) {
  if (tareas.length === 0) return <p className="px-4 py-8 text-center text-sm text-slate-500">{vacio}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {tareas.map((t) => (
        <li key={t.id}>
          <Link href={`/tareas/${t.id}`} className="flex flex-col gap-1.5 px-4 py-3 hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <InsigniaImportancia importancia={t.importancia} />
                <span className="truncate font-medium text-slate-900">{t.titulo}</span>
                {t.esNudo && <span className="rounded bg-violet-100 px-1.5 text-[11px] font-bold text-violet-800">NUDO</span>}
                {t.bloqueada && <span className="rounded bg-orange-100 px-1.5 text-[11px] font-bold text-orange-800">BLOQUEADA</span>}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                {t.tema && t.tema !== t.titulo && <span className="font-medium text-slate-600">{t.tema}</span>}
                <PuntoTipo nombre={t.tipoNombre} color={t.tipoColor} />
                <InsigniaBarrio codigo={t.barrioCodigo} nombre={t.barrioNombre} color={t.barrioColor} />
                {t.responsableNombre && <span>👤 {t.responsableNombre}</span>}
                {t.subtareas > 0 && (
                  <span>☑ {t.subtareas - t.subtareasAbiertas}/{t.subtareas} subtareas</span>
                )}
                {t.etiquetas.map((e) => (
                  <span key={e} className="rounded bg-slate-100 px-1.5 text-slate-600">#{e}</span>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end">
              <InsigniaEstado estado={t.estado} />
              <div className="flex items-center gap-2">
                <span className="hidden text-xs text-slate-400 sm:inline">{formatoFecha(t.fechaTermino)}</span>
                <ChipPlazo t={t} />
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

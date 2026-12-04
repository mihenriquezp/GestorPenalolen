"use client";

import type { FilaTarea } from "@/lib/tareas";
import { DIAS_NUEVA, ESTADOS_CERRADOS } from "@/lib/constantes";
import { diferenciaDias, formatoFecha, hoy } from "@/lib/fechas";
import { ChipPlazo, InsigniaBarrio, InsigniaImportancia, PuntoTipo } from "./Insignias";
import { EnlaceTarea, useModalTarea } from "./tarea/ModalTarea";
import { SelectorEstado } from "./tarea/SelectorEstado";

/** Insignia «Nueva»: tarea pendiente ingresada hace pocos días (ya no es un estado). */
function esNueva(t: FilaTarea) {
  return !(ESTADOS_CERRADOS as string[]).includes(t.estado) && !!t.fechaIngreso && diferenciaDias(t.fechaIngreso, hoy()) <= DIAS_NUEVA;
}

/**
 * Listado de tareas. Al hacer clic en una fila se abre la ventana emergente de la tarea;
 * el estado se puede cambiar directamente con el menú de la derecha.
 */
export function ListaTareas({ tareas, vacio = "No hay tareas para mostrar." }: { tareas: FilaTarea[]; vacio?: string }) {
  const modal = useModalTarea();
  if (tareas.length === 0) return <p className="px-4 py-6 text-center text-sm text-slate-500">{vacio}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {tareas.map((t) => (
        <li
          key={t.id}
          onClick={(e) => {
            // Los clics sobre enlaces o controles ya hacen lo suyo.
            if ((e.target as HTMLElement).closest("a, button, select, input")) return;
            modal?.abrir(t.id);
          }}
          className="flex cursor-pointer flex-col gap-1 px-3 py-2 hover:bg-slate-50 sm:flex-row sm:items-center sm:gap-3"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <InsigniaImportancia importancia={t.importancia} />
              <EnlaceTarea id={t.id} className="truncate font-medium text-slate-900 hover:text-marca-500">
                {t.titulo}
              </EnlaceTarea>
              {esNueva(t) && <span className="rounded bg-sky-100 px-1.5 text-[11px] font-bold text-sky-800">NUEVA</span>}
              {t.esNudo && <span className="rounded bg-violet-100 px-1.5 text-[11px] font-bold text-violet-800">NUDO</span>}
              {t.bloqueada && <span className="rounded bg-orange-100 px-1.5 text-[11px] font-bold text-orange-800">BLOQUEADA</span>}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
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
          <div className="flex shrink-0 items-center gap-2 sm:flex-col sm:items-end sm:gap-1">
            <SelectorEstado tareaId={t.id} estado={t.estado} />
            <div className="flex items-center gap-2">
              <span className="hidden text-xs text-slate-400 sm:inline">{formatoFecha(t.fechaTermino)}</span>
              <ChipPlazo t={t} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

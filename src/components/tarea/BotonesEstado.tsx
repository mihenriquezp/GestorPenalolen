"use client";

import type { EstadoTarea } from "@/db/schema";
import { ESTADOS } from "@/lib/constantes";
import { useEstado } from "./useEstado";

/** Fila de botones para cambiar el estado (ficha de la tarea y ventana emergente). */
export function BotonesEstado({ tareaId, estado: inicial, alCambiar }: { tareaId: number; estado: string; alCambiar?: (e: EstadoTarea) => void }) {
  const { estado, cambiar, pendiente, error } = useEstado(tareaId, inicial, alCambiar);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {ESTADOS.map((e) => {
          const actual = e.valor === estado;
          return (
            <button
              key={e.valor}
              type="button"
              onClick={() => cambiar(e.valor)}
              disabled={pendiente}
              aria-pressed={actual}
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 transition disabled:cursor-wait ${e.color} ${
                actual ? "ring-2 ring-offset-1" : "opacity-60 hover:opacity-100"
              }`}
            >
              {actual && "✓ "}
              {e.etiqueta}
            </button>
          );
        })}
        {pendiente && <span className="text-xs text-slate-400">Guardando…</span>}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}

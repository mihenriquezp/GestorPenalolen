"use client";

import type { EstadoTarea } from "@/db/schema";
import { ESTADOS, infoEstado } from "@/lib/constantes";
import { useEstado } from "./useEstado";

/** Menú compacto para cambiar el estado directamente desde los listados. */
export function SelectorEstado({ tareaId, estado: inicial }: { tareaId: number; estado: string }) {
  const { estado, cambiar, pendiente, error } = useEstado(tareaId, inicial);
  const info = infoEstado(estado);
  return (
    <span className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <select
        aria-label="Cambiar estado"
        title={error ?? "Cambiar estado"}
        value={estado}
        disabled={pendiente}
        onChange={(e) => cambiar(e.target.value as EstadoTarea)}
        className={`cursor-pointer appearance-none rounded-full py-0.5 pr-5 pl-2 text-xs font-medium ring-1 outline-none hover:ring-2 focus:ring-2 disabled:cursor-wait disabled:opacity-60 ${info.color} ${
          error ? "ring-2 ring-rose-500" : ""
        }`}
      >
        {ESTADOS.map((e) => (
          <option key={e.valor} value={e.valor}>
            {e.etiqueta}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-[9px] opacity-70">▼</span>
    </span>
  );
}

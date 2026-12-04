"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { fijarEstadoMesa } from "@/app/acciones/mesa";
import type { EstadoTarea } from "@/db/schema";
import { ESTADOS, infoEstado } from "@/lib/constantes";

/** Menú compacto para cambiar el estado de un tema de la Mesa de seguridad desde la lista. */
export function SelectorEstadoMesa({ id, estado: inicial }: { id: number; estado: string }) {
  const router = useRouter();
  const [estado, setEstado] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  useEffect(() => setEstado(inicial), [inicial]);
  const info = infoEstado(estado);

  function cambiar(nuevo: EstadoTarea) {
    const anterior = estado;
    setEstado(nuevo);
    setError(null);
    iniciar(async () => {
      try {
        const r = await fijarEstadoMesa(id, nuevo);
        if (!r.ok) {
          setEstado(anterior);
          setError(r.error);
          return;
        }
        router.refresh();
      } catch {
        setEstado(anterior);
        setError("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      }
    });
  }

  return (
    <span className="relative inline-flex">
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

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { fijarEstado } from "@/app/acciones/tareas";
import type { EstadoTarea } from "@/db/schema";

/** Estado de una tarea con cambio inmediato en pantalla y guardado en el servidor. */
export function useEstado(tareaId: number, inicial: string, alCambiar?: (e: EstadoTarea) => void) {
  const router = useRouter();
  const [estado, setEstado] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  // Si la página se recarga con otro valor, lo tomamos.
  useEffect(() => setEstado(inicial), [inicial]);

  function cambiar(nuevo: EstadoTarea) {
    if (nuevo === estado) return;
    const anterior = estado;
    setEstado(nuevo);
    setError(null);
    iniciar(async () => {
      try {
        const r = await fijarEstado(tareaId, nuevo);
        if (!r.ok) {
          setEstado(anterior);
          setError(r.error);
          return;
        }
        alCambiar?.(nuevo);
        router.refresh();
      } catch {
        setEstado(anterior);
        setError("No se pudo guardar. Revisa tu conexión e intenta de nuevo.");
      }
    });
  }

  return { estado, cambiar, pendiente, error };
}

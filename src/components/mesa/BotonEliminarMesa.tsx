"use client";

import { eliminarTemaMesa } from "@/app/acciones/mesa";

/** Eliminar un tema: va al final de la página (no en la esquina, donde suele ir «cerrar») y pide confirmación. */
export function BotonEliminarMesa({ id }: { id: number }) {
  return (
    <form
      action={eliminarTemaMesa}
      onSubmit={(e) => {
        if (!confirm("¿Eliminar este tema de la Mesa de seguridad? No se puede deshacer.")) e.preventDefault();
      }}
      className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50/50 p-3"
    >
      <input type="hidden" name="id" value={id} />
      <p className="text-sm text-slate-600">Si este tema se ingresó por error, puedes eliminarlo. Para darlo por terminado, mejor cambia su estado.</p>
      <button className="btn-peligro">Eliminar tema</button>
    </form>
  );
}

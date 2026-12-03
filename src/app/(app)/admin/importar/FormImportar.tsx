"use client";

import { useActionState } from "react";
import { importarDesdeExcel } from "@/app/acciones/admin";
import { Mensaje } from "@/components/Mensaje";

export function FormImportar() {
  const [estado, accion, pendiente] = useActionState(importarDesdeExcel, undefined);
  return (
    <form action={accion} className="tarjeta space-y-4 p-5">
      <input type="file" name="archivo" accept=".xlsx" required className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-marca-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-marca-700" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="asignarme" defaultChecked /> Asignarme las tareas que no tienen «Gestor a cargo»</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="reemplazar" /> Borrar antes lo importado anteriormente desde Excel (evita duplicados)</label>
      <Mensaje estado={estado} />
      {estado?.resultado && (
        <ul className="rounded-lg bg-slate-50 p-3 text-sm">
          {Object.entries(estado.resultado.porHoja).map(([h, n]) => <li key={h}>{h}: {n} tareas</li>)}
          <li>Contrapartes nuevas: {estado.resultado.contrapartesCreadas}</li>
          {estado.resultado.usuariosCreados.length > 0 && <li>Usuarios creados: {estado.resultado.usuariosCreados.join(", ")}</li>}
        </ul>
      )}
      <button className="btn-primario" disabled={pendiente}>{pendiente ? "Importando… (puede tardar un minuto)" : "Importar"}</button>
    </form>
  );
}

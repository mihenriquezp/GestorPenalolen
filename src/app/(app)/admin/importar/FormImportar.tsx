"use client";

import { useActionState } from "react";
import { importarDesdeExcel } from "@/app/acciones/admin";
import { Mensaje } from "@/components/Mensaje";

export function FormImportar({ usuarios, porDefecto }: { usuarios: { id: number; nombre: string }[]; porDefecto: number | null }) {
  const [estado, accion, pendiente] = useActionState(importarDesdeExcel, undefined);
  return (
    <form action={accion} className="tarjeta space-y-4 p-4">
      <input type="file" name="archivo" accept=".xlsx" required className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-marca-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-marca-700" />
      <div>
        <label className="etiqueta-campo">Responsable de las tareas sin «Gestor a cargo»</label>
        <select name="responsableId" defaultValue={porDefecto ?? ""} className="campo">
          <option value="">Sin responsable</option>
          {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </select>
      </div>
      <fieldset className="space-y-2 text-sm">
        <legend className="etiqueta-campo">Si ya importaste este Excel antes</legend>
        <label className="flex items-start gap-2"><input type="radio" name="modo" value="actualizar" defaultChecked className="mt-1" /> <span><strong>Actualizar lo ya importado (recomendado).</strong> Reconoce las tareas que ya están y les pone el estado del Excel, sin duplicarlas. Solo agrega las que falten. Las tareas que alguien ya cambió en la app no se tocan.</span></label>
        <label className="flex items-start gap-2"><input type="radio" name="modo" value="reemplazar" className="mt-1" /> <span><strong>Borrar lo importado y cargar de nuevo.</strong> Elimina todas las tareas que vinieron del Excel (con sus notas y cambios) y las vuelve a crear.</span></label>
        <label className="flex items-start gap-2"><input type="radio" name="modo" value="agregar" className="mt-1" /> <span><strong>Agregar todo como nuevo.</strong> Úsalo solo la primera vez: si ya importaste, se duplicarán.</span></label>
      </fieldset>
      <p className="text-xs text-slate-500">Las filas con la primera columna marcada (VERDADERO) quedan como <strong>Resuelto</strong>, con fecha de cierre igual a la fecha de vencimiento; las demás quedan <strong>Pendiente</strong>. El texto de la columna «Estado» se guarda como nota de cada tarea.</p>
      <Mensaje estado={estado} />
      {estado?.resultado && (
        <ul className="rounded-lg bg-slate-50 p-3 text-sm">
          {Object.entries(estado.resultado.porHoja).map(([h, n]) => <li key={h}>{h}: {n} tareas</li>)}
          <li>Nuevas: {estado.resultado.tareas} · Actualizadas: {estado.resultado.actualizadas}{estado.resultado.respetadas > 0 && ` (${estado.resultado.respetadas} ya modificadas en la app, se dejaron igual)`}</li>
          <li>Marcadas como finalizadas en el Excel (Resuelto): {estado.resultado.finalizadas}</li>
          <li>Contrapartes nuevas: {estado.resultado.contrapartesCreadas}</li>
          {estado.resultado.usuariosCreados.length > 0 && <li>Usuarios creados: {estado.resultado.usuariosCreados.join(", ")}</li>}
        </ul>
      )}
      <button className="btn-primario" disabled={pendiente}>{pendiente ? "Importando… (puede tardar un minuto)" : "Importar"}</button>
    </form>
  );
}

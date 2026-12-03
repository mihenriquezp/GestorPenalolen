"use client";

import { useActionState, useRef } from "react";
import { agregarCorreo, subirAdjuntos } from "@/app/acciones/tareas";
import { Mensaje } from "@/components/Mensaje";

export function FormAdjuntos({ tareaId }: { tareaId: number }) {
  const [estado, accion, pendiente] = useActionState(subirAdjuntos, undefined);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={async (fd) => { await accion(fd); ref.current?.reset(); }} className="space-y-2">
      <input type="hidden" name="tareaId" value={tareaId} />
      <input type="file" name="archivos" multiple className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-marca-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-marca-700" />
      <div className="flex items-center gap-3">
        <button className="btn-secundario" disabled={pendiente}>{pendiente ? "Subiendo…" : "Adjuntar"}</button>
        <span className="text-xs text-slate-500">Máx. 4 MB por archivo.</span>
      </div>
      <Mensaje estado={estado} />
    </form>
  );
}

export function FormCorreo({ tareaId }: { tareaId: number }) {
  const [estado, accion, pendiente] = useActionState(agregarCorreo, undefined);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={async (fd) => { await accion(fd); ref.current?.reset(); }} className="space-y-2">
      <input type="hidden" name="tareaId" value={tareaId} />
      <div className="grid gap-2 sm:grid-cols-2">
        <input name="enlace" type="url" className="campo sm:col-span-2" placeholder="Enlace al correo (Outlook web, Gmail…)" />
        <input name="asunto" className="campo" placeholder="Asunto (se lee solo desde el .eml)" />
        <input name="remitente" className="campo" placeholder="De" />
      </div>
      <label className="block text-sm text-slate-600">
        o adjunta el correo (.eml / .msg):
        <input type="file" name="eml" accept=".eml,.msg,message/rfc822" className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-marca-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-marca-700" />
      </label>
      <button className="btn-secundario" disabled={pendiente}>{pendiente ? "Guardando…" : "Asociar correo"}</button>
      <Mensaje estado={estado} />
    </form>
  );
}

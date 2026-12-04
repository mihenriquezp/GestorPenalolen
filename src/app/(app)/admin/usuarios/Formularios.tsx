"use client";

import { useActionState } from "react";
import { crearUsuario, generarEnlace, guardarResponsablePorDefecto, reasignarTareas } from "@/app/acciones/admin";
import { useEnvio } from "@/components/useEnvio";
import { Mensaje } from "@/components/Mensaje";

export function FormNuevoUsuario() {
  const [estado, accion, pendiente] = useActionState(crearUsuario, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="tarjeta h-fit space-y-3 p-4">
      <h2 className="font-semibold">Nuevo usuario</h2>
      <div><label className="etiqueta-campo">Nombre *</label><input name="nombre" required className="campo" placeholder="Pedro González" /></div>
      <div><label className="etiqueta-campo">Cargo</label><input name="cargo" className="campo" placeholder="Gestor territorial Lo Hermida" /></div>
      <div>
        <label className="etiqueta-campo">Correo (opcional)</label>
        <input name="email" type="email" className="campo" placeholder="pedro@peñalolen.cl" />
        <p className="mt-1 text-xs text-slate-500">Si lo indicas, solo esa persona podrá reclamar este usuario.</p>
      </div>
      <div>
        <label className="etiqueta-campo">Perfil</label>
        <select name="rol" className="campo"><option value="gestor">Gestor</option><option value="administrador">Administrador</option></select>
      </div>
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente}>Crear usuario</button>
    </form>
  );
}

export function FormEnlace({ id, activo }: { id: number; activo: boolean }) {
  const [estado, accion, pendiente] = useActionState(generarEnlace, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="space-y-1">
      <input type="hidden" name="id" value={id} />
      <button className="btn-secundario w-full py-1 text-xs" disabled={pendiente}>
        {activo ? "Enviar enlace para nueva contraseña" : "Reenviar enlace de activación"}
      </button>
      {estado?.ok && <p className="break-all rounded bg-emerald-50 p-2 text-[11px] text-emerald-800 select-all">{estado.ok}</p>}
      {estado?.error && <Mensaje estado={estado} />}
    </form>
  );
}

type Persona = { id: number; nombre: string; tareas: number };

export function FormResponsableDefecto({ personas, actual }: { personas: Persona[]; actual: number | null }) {
  const [estado, accion, pendiente] = useActionState(guardarResponsablePorDefecto, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="tarjeta space-y-3 p-4">
      <h2 className="font-semibold">Responsable por defecto</h2>
      <p className="text-sm text-slate-600">
        Las tareas nuevas y las importadas desde Excel sin «Gestor a cargo» quedan a nombre de esta persona.
      </p>
      <select name="responsableId" defaultValue={actual ?? ""} className="campo">
        <option value="">Sin responsable</option>
        {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
      </select>
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente}>Guardar</button>
    </form>
  );
}

export function FormReasignar({ personas, desde, hacia }: { personas: Persona[]; desde: number | null; hacia: number | null }) {
  const [estado, accion, pendiente] = useActionState(reasignarTareas, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="tarjeta space-y-3 p-4">
      <h2 className="font-semibold">Pasar tareas de una persona a otra</h2>
      <div>
        <label className="etiqueta-campo">Tareas de</label>
        <select name="desdeId" defaultValue={desde ?? ""} required className="campo">
          <option value="" disabled>Elige…</option>
          {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.tareas})</option>)}
        </select>
      </div>
      <div>
        <label className="etiqueta-campo">Pasarlas a</label>
        <select name="haciaId" defaultValue={hacia ?? ""} className="campo">
          <option value="">Sin responsable</option>
          {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="soloAbiertas" /> Solo las tareas abiertas (no cerradas)</label>
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente}>{pendiente ? "Pasando…" : "Pasar tareas"}</button>
    </form>
  );
}

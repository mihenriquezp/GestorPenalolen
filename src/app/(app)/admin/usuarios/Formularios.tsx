"use client";

import { useActionState } from "react";
import { crearUsuario, generarEnlace } from "@/app/acciones/admin";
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

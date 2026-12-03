"use client";

import { useActionState } from "react";
import { accionDefinirClave } from "@/app/acciones/auth";
import { useEnvio } from "@/components/useEnvio";
import { Mensaje } from "@/components/Mensaje";

export default function FormClave({ token, nombre, email }: { token: string; nombre: string; email: string }) {
  const [estado, accion, pendiente] = useActionState(accionDefinirClave, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="space-y-4">
      <h2 className="text-lg font-semibold">Hola {nombre}</h2>
      <p className="text-sm text-slate-600">
        Tu correo <strong>{email}</strong> quedó confirmado. Ahora crea tu contraseña.
      </p>
      <input type="hidden" name="token" value={token} />
      <div>
        <label className="etiqueta-campo">Contraseña (mínimo 8 caracteres)</label>
        <input name="clave" type="password" minLength={8} required autoComplete="new-password" className="campo" />
      </div>
      <div>
        <label className="etiqueta-campo">Repite la contraseña</label>
        <input name="clave2" type="password" minLength={8} required autoComplete="new-password" className="campo" />
      </div>
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente}>Guardar y entrar</button>
    </form>
  );
}

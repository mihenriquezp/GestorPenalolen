"use client";

import Link from "next/link";
import { useActionState } from "react";
import { accionLogin } from "@/app/acciones/auth";
import { useEnvio } from "@/components/useEnvio";
import { Mensaje } from "@/components/Mensaje";

export default function Login() {
  const [estado, accion, pendiente] = useActionState(accionLogin, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="space-y-4">
      <h2 className="text-lg font-semibold">Iniciar sesión</h2>
      <div>
        <label className="etiqueta-campo" htmlFor="email">Correo institucional</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="campo" placeholder="nombre@peñalolen.cl" />
      </div>
      <div>
        <label className="etiqueta-campo" htmlFor="clave">Contraseña</label>
        <input id="clave" name="clave" type="password" required autoComplete="current-password" className="campo" />
      </div>
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente}>{pendiente ? "Entrando…" : "Entrar"}</button>
      <div className="flex justify-between text-sm">
        <Link href="/registro" className="enlace">Crear mi cuenta</Link>
        <Link href="/recuperar" className="enlace">Olvidé mi contraseña</Link>
      </div>
    </form>
  );
}

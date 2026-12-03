"use client";

import Link from "next/link";
import { useActionState } from "react";
import { accionRecuperar } from "@/app/acciones/auth";
import { useEnvio } from "@/components/useEnvio";
import { Mensaje } from "@/components/Mensaje";

export default function Recuperar() {
  const [estado, accion, pendiente] = useActionState(accionRecuperar, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="space-y-4">
      <h2 className="text-lg font-semibold">Crear una nueva contraseña</h2>
      <p className="text-sm text-slate-600">Te enviaremos un enlace a tu correo institucional.</p>
      <input name="email" type="email" required className="campo" placeholder="nombre@peñalolen.cl" />
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente}>Enviar enlace</button>
      <Link href="/login" className="enlace block text-center text-sm">Volver</Link>
    </form>
  );
}

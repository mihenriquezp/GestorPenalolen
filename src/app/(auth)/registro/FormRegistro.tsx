"use client";

import Link from "next/link";
import { useActionState } from "react";
import { accionRegistro } from "@/app/acciones/auth";
import { useEnvio } from "@/components/useEnvio";
import { Mensaje } from "@/components/Mensaje";

export default function FormRegistro({
  disponibles,
  dominios,
}: {
  disponibles: { id: number; nombre: string; cargo: string | null }[];
  dominios: string;
}) {
  const [estado, accion, pendiente] = useActionState(accionRegistro, undefined);
  const enviar = useEnvio(accion);
  if (estado?.ok)
    return (
      <div className="space-y-4">
        <Mensaje estado={estado} />
        <Link href="/login" className="enlace block text-center text-sm">Ir a iniciar sesión</Link>
      </div>
    );
  return (
    <form onSubmit={enviar} className="space-y-4">
      <h2 className="text-lg font-semibold">Crear mi cuenta</h2>
      {disponibles.length === 0 ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          No hay usuarios disponibles. Pide a un administrador que te cree en el sistema.
        </p>
      ) : (
        <>
          <div>
            <label className="etiqueta-campo" htmlFor="usuarioId">¿Quién eres?</label>
            <select id="usuarioId" name="usuarioId" required className="campo" defaultValue="">
              <option value="" disabled>Elige tu nombre…</option>
              {disponibles.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}{u.cargo ? ` — ${u.cargo}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="etiqueta-campo" htmlFor="email">Tu correo institucional</label>
            <input id="email" name="email" type="email" required className="campo" placeholder="nombre@peñalolen.cl" />
            <p className="mt-1 text-xs text-slate-500">Solo correos {dominios}. Te enviaremos un enlace para confirmarlo.</p>
          </div>
          <Mensaje estado={estado} />
          <button className="btn-primario w-full" disabled={pendiente}>Continuar</button>
        </>
      )}
      <Link href="/login" className="enlace block text-center text-sm">Ya tengo cuenta</Link>
    </form>
  );
}

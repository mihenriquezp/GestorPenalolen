"use client";

import { startTransition, useActionState, useState } from "react";
import { crearUsuario, generarEnlace, guardarResponsablePorDefecto, reasignarTareas, unirPersonas } from "@/app/acciones/admin";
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

type PersonaUnir = Persona & { conCuenta: boolean; alias: string[] };

/**
 * Indica que varios nombres son la misma persona (p. ej. «Santi», «Santiago», «Santiago Vargas»).
 * Se elige el nombre principal; las tareas e historial de los demás pasan a ese, y sus nombres
 * quedan como «otros nombres» para que el Excel no los vuelva a crear.
 */
export function FormUnirPersonas({ personas, sugerencias }: { personas: PersonaUnir[]; sugerencias: number[][] }) {
  const [estado, accion, pendiente] = useActionState(unirPersonas, undefined);
  const [principal, setPrincipal] = useState<number | "">("");
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set());
  const nombre = (id: number) => personas.find((p) => p.id === id)?.nombre ?? "";

  function usarSugerencia(grupo: number[]) {
    // Principal sugerida: la que ya tiene cuenta, si no la de nombre más largo (más completo).
    const ordenadas = grupo
      .map((id) => personas.find((p) => p.id === id)!)
      .filter(Boolean)
      .sort((a, b) => Number(b.conCuenta) - Number(a.conCuenta) || b.nombre.length - a.nombre.length);
    setPrincipal(ordenadas[0].id);
    setMarcadas(new Set(ordenadas.slice(1).map((p) => p.id)));
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!principal) return;
    const otros = [...marcadas].filter((id) => id !== principal);
    const fd = new FormData();
    fd.set("principalId", String(principal));
    otros.forEach((id) => fd.append("otrosIds", String(id)));
    if (otros.length) {
      const total = otros.reduce((n, id) => n + (personas.find((p) => p.id === id)?.tareas ?? 0), 0);
      const msg =
        `¿Unir a ${otros.map(nombre).join(", ")} con ${nombre(principal)}?\n\n` +
        `Sus ${total} tarea(s), notas e historial pasarán a ${nombre(principal)}, y esos nombres se borrarán de la lista de usuarios ` +
        `(quedarán como «otros nombres» de ${nombre(principal)} para el Excel). No se puede deshacer.`;
      if (!confirm(msg)) return;
    }
    startTransition(() => accion(fd));
    setMarcadas(new Set());
  }

  return (
    <form onSubmit={enviar} className="tarjeta space-y-3 p-4">
      <h2 className="font-semibold">Unir nombres de una misma persona</h2>
      <p className="text-sm text-slate-600">
        Si el Excel trae a alguien escrito de varias formas (Santi, Santiago, Santiago Vargas), elige el nombre principal y marca los demás.
      </p>
      {sugerencias.length > 0 && (
        <div className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900 ring-1 ring-amber-200">
          <p className="mb-1 font-medium">¿Podrían ser la misma persona?</p>
          <ul className="space-y-1">
            {sugerencias.map((g) => (
              <li key={g.join("-")}>
                <button type="button" className="enlace text-left" onClick={() => usarSugerencia(g)}>
                  {g.map(nombre).join(" · ")}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <label className="etiqueta-campo">Nombre principal (el que se queda)</label>
        <select value={principal} onChange={(e) => setPrincipal(Number(e.target.value) || "")} required className="campo">
          <option value="" disabled>Elige…</option>
          {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.tareas})</option>)}
        </select>
      </div>
      <div>
        <label className="etiqueta-campo">Es la misma persona que…</label>
        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
          {personas
            .filter((p) => p.id !== principal)
            .map((p) => (
              <label key={p.id} className={`flex items-center gap-2 text-sm ${p.conCuenta ? "text-slate-400" : ""}`}>
                <input
                  type="checkbox"
                  disabled={p.conCuenta}
                  checked={marcadas.has(p.id)}
                  onChange={(e) => {
                    const s = new Set(marcadas);
                    if (e.target.checked) s.add(p.id);
                    else s.delete(p.id);
                    setMarcadas(s);
                  }}
                />
                {p.nombre} <span className="text-xs text-slate-500">({p.tareas}{p.conCuenta ? ", tiene cuenta" : ""})</span>
              </label>
            ))}
        </div>
        <p className="mt-1 text-xs text-slate-500">Una persona que ya tiene cuenta solo puede ser la principal.</p>
      </div>
      <Mensaje estado={estado} />
      <button className="btn-primario w-full" disabled={pendiente || !principal || ![...marcadas].some((id) => id !== principal)}>
        {pendiente ? "Uniendo…" : "Unir"}
      </button>
    </form>
  );
}

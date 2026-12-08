"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { guardarTarea } from "@/app/acciones/tareas";
import type { Tarea } from "@/db/schema";
import { ESTADOS, ESTADOS_CERRADOS, IMPORTANCIAS, PLAZO_DEFECTO_DIAS } from "@/lib/constantes";
import { useEnvio } from "@/components/useEnvio";
import { BotonCerrar } from "./BotonCerrar";
import { Mensaje } from "./Mensaje";
import { SelectorUbicacion } from "./mapa";

type Op = { id: number; nombre: string };

function sumar(f: string, d: number) {
  const x = new Date(f + "T12:00:00Z");
  x.setUTCDate(x.getUTCDate() + d);
  return x.toISOString().slice(0, 10);
}

export function FormularioTarea({
  tarea,
  padre,
  etiquetasActuales = [],
  catalogo,
  hoy,
  usuarioId,
  titulo,
}: {
  titulo: string;
  tarea?: Tarea;
  padre?: { id: number; titulo: string; barrioId: number | null; tipoId: number | null; tema: string | null };
  etiquetasActuales?: string[];
  catalogo: {
    barrios: { id: number; codigo: string; nombre: string; color: string; geometria: unknown }[];
    tipos: Op[];
    usuarios: Op[];
    etiquetas: Op[];
    contrapartes?: { id: number; area: string; nombre: string | null }[];
  };
  hoy: string;
  usuarioId: number | null;
}) {
  const [estado, accion, pendiente] = useActionState(guardarTarea, undefined);
  const enviar = useEnvio(accion);
  const [ingreso, setIngreso] = useState(tarea?.fechaIngreso ?? hoy);
  const [termino, setTermino] = useState(tarea?.fechaTermino ?? sumar(hoy, PLAZO_DEFECTO_DIAS));
  const [terminoTocado, setTerminoTocado] = useState(!!tarea);
  const [est, setEst] = useState<string>(tarea?.estado ?? "pendiente");
  const cerrado = (ESTADOS_CERRADOS as string[]).includes(est);
  const volver = tarea ? `/tareas/${tarea.id}` : padre ? `/tareas/${padre.id}` : "/tareas";
  const textoBoton = pendiente ? "Guardando…" : tarea ? "Guardar cambios" : "Crear tarea";

  return (
    <form onSubmit={enviar} className="space-y-4">
      {/* Encabezado con botón para guardar rápido sin bajar hasta el final */}
      <div className="flex items-start gap-3">
        <BotonCerrar href={volver} etiqueta="Cerrar sin guardar" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold text-slate-900">{titulo}</h1>
          {!tarea && <p className="mt-0.5 text-sm text-slate-500">Solo el título es obligatorio; el resto lo puedes completar después.</p>}
        </div>
        <button className={`${tarea ? "btn-primario" : "btn-nueva"} shrink-0`} disabled={pendiente}>{textoBoton}</button>
      </div>
      <Mensaje estado={estado} />
      {tarea && <input type="hidden" name="id" value={tarea.id} />}
      {padre && <input type="hidden" name="padreId" value={padre.id} />}
      {padre && (
        <p className="rounded-lg bg-marca-50 px-3 py-2 text-sm text-marca-700">
          Subtarea de <Link className="font-semibold underline" href={`/tareas/${padre.id}`}>{padre.titulo}</Link>
        </p>
      )}

      <section className="tarjeta grid gap-4 p-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className="etiqueta-campo">Título *</label>
          <input name="titulo" required autoFocus={!tarea} defaultValue={tarea?.titulo} className="campo text-base" placeholder="¿Qué hay que hacer?" />
        </div>
        <div>
          <label className="etiqueta-campo">Tema</label>
          <input name="tema" defaultValue={tarea?.tema ?? padre?.tema ?? ""} className="campo" placeholder="p. ej. Comodato Galvarino" />
        </div>
        {/* Macrosector: la gran categoría de la tarea (lugar o tipo), por eso va junto al tema. */}
        <div>
          <label className="etiqueta-campo">Macrosector</label>
          <select name="barrioId" defaultValue={tarea?.barrioId ?? padre?.barrioId ?? ""} className="campo">
            <option value="">Sin macrosector</option>
            {catalogo.barrios.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
          </select>
        </div>
        {/* Todas las tareas son GESCOM: el tipo ya no se muestra, pero se conserva el valor guardado. */}
        <input type="hidden" name="tipoId" value={tarea?.tipoId ?? padre?.tipoId ?? catalogo.tipos[0]?.id ?? ""} />
        <div className="md:col-span-2">
          <label className="etiqueta-campo">Descripción</label>
          <textarea name="descripcion" rows={4} defaultValue={tarea?.descripcion ?? ""} className="campo" />
        </div>
        <div>
          <label className="etiqueta-campo">Estado</label>
          <select name="estado" value={est} onChange={(e) => setEst(e.target.value)} className="campo">
            {ESTADOS.map((e) => <option key={e.valor} value={e.valor}>{e.etiqueta}</option>)}
          </select>
        </div>
        <div>
          <label className="etiqueta-campo">Importancia</label>
          <div className="flex gap-2">
            {IMPORTANCIAS.map((i) => (
              <label key={i.valor} className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 py-2 text-sm has-[:checked]:border-marca-500 has-[:checked]:bg-marca-50 has-[:checked]:font-semibold">
                <input type="radio" name="importancia" value={i.valor} defaultChecked={(tarea?.importancia ?? "media") === i.valor} className="sr-only" />
                {i.etiqueta}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label className="etiqueta-campo">Responsable</label>
          <select name="responsableId" defaultValue={tarea?.responsableId ?? usuarioId ?? ""} className="campo">
            <option value="">Sin responsable</option>
            {catalogo.usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombre}</option>)}
          </select>
        </div>
        <div>
          <label className="etiqueta-campo">Etiquetas (separadas por coma)</label>
          <input name="etiquetas" list="lista-etiquetas" defaultValue={etiquetasActuales.join(", ")} className="campo" placeholder="comodato, áreas verdes…" />
          <datalist id="lista-etiquetas">
            {catalogo.etiquetas.map((e) => <option key={e.id} value={e.nombre} />)}
          </datalist>
        </div>
        <label className="flex items-center gap-2 text-sm md:col-span-2">
          <input type="checkbox" name="esNudo" defaultChecked={tarea?.esNudo} />
          <span><strong>Tarea nudo</strong>: bloquea o condiciona a otras tareas (las interconexiones se definen en el detalle).</span>
        </label>
        {padre && catalogo.contrapartes && catalogo.contrapartes.length > 0 && (
          <div className="md:col-span-2">
            <label className="etiqueta-campo">Contraparte de esta subtarea (opcional)</label>
            <select name="contraparteId" className="campo" defaultValue="">
              <option value="">—</option>
              {catalogo.contrapartes.map((c) => (
                <option key={c.id} value={c.id}>{c.area}{c.nombre ? ` – ${c.nombre}` : ""}</option>
              ))}
            </select>
          </div>
        )}
      </section>

      <section className="tarjeta grid gap-4 p-4 md:grid-cols-4">
        <h3 className="font-semibold md:col-span-4">Fechas</h3>
        <div>
          <label className="etiqueta-campo">Ingreso del requerimiento</label>
          <input
            type="date"
            name="fechaIngreso"
            value={ingreso}
            onChange={(e) => {
              setIngreso(e.target.value);
              if (!terminoTocado && e.target.value) setTermino(sumar(e.target.value, PLAZO_DEFECTO_DIAS));
            }}
            className="campo"
          />
        </div>
        <div>
          <label className="etiqueta-campo">Inicio real del problema</label>
          <input type="date" name="fechaProblema" defaultValue={tarea?.fechaProblema ?? ""} max={ingreso} className="campo" />
        </div>
        <div>
          <label className="etiqueta-campo">Fecha de término (plazo)</label>
          <input
            type="date"
            name="fechaTermino"
            value={termino}
            onChange={(e) => {
              setTermino(e.target.value);
              setTerminoTocado(true);
            }}
            className="campo"
          />
          <p className="mt-1 text-xs text-slate-500">Por defecto, {PLAZO_DEFECTO_DIAS} días desde el ingreso.</p>
        </div>
        <div>
          <label className="etiqueta-campo">Fecha de cierre</label>
          <input type="date" name="fechaCierre" defaultValue={tarea?.fechaCierre ?? ""} disabled={!cerrado} className="campo disabled:bg-slate-100" />
          <p className="mt-1 text-xs text-slate-500">{cerrado ? "Si la dejas vacía, se usa la fecha de hoy." : "Se completa al cerrar la tarea."}</p>
        </div>
      </section>

      <section className="tarjeta grid gap-4 p-4 md:grid-cols-2">
        <h3 className="font-semibold md:col-span-2">Ubicación</h3>
        <div>
          <label className="etiqueta-campo">Dirección o referencia</label>
          <input name="direccion" defaultValue={tarea?.direccion ?? ""} className="campo" placeholder="p. ej. Las Perdices 7275" />
        </div>
        <div className="md:col-span-2">
          <SelectorUbicacion lat={tarea?.lat ?? null} lng={tarea?.lng ?? null} barrios={catalogo.barrios} />
        </div>
      </section>

      <section className="tarjeta p-4">
        <label className="etiqueta-campo">Resultado</label>
        <textarea name="resultado" rows={3} defaultValue={tarea?.resultado ?? ""} className="campo" placeholder="¿Qué se logró? ¿Cómo se cerró?" />
      </section>

      <Mensaje estado={estado} />
      <div className="flex gap-2">
        <button className={tarea ? "btn-primario" : "btn-nueva"} disabled={pendiente}>{textoBoton}</button>
        <Link href={volver} className="btn-secundario">Cancelar</Link>
      </div>
    </form>
  );
}

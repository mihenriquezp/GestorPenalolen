"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useState, useTransition, type MouseEvent, type ReactNode } from "react";
import { agregarNotaRapida, resumenTarea, type ResumenTarea } from "@/app/acciones/tareas";
import { formatoFecha, formatoFechaHora } from "@/lib/fechas";
import { ChipPlazo, InsigniaBarrio, InsigniaImportancia, PuntoTipo } from "../Insignias";
import { BotonesEstado } from "./BotonesEstado";

const Contexto = createContext<{ abrir: (id: number) => void } | null>(null);

export function useModalTarea() {
  return useContext(Contexto);
}

/** Envuelve las páginas para que cualquier tarea se pueda abrir en una ventana emergente. */
export function ProveedorModalTarea({ children }: { children: ReactNode }) {
  const [id, setId] = useState<number | null>(null);
  const abrir = useCallback((n: number) => setId(n), []);
  return (
    <Contexto.Provider value={{ abrir }}>
      {children}
      {id != null && <Modal key={id} id={id} cerrar={() => setId(null)} />}
    </Contexto.Provider>
  );
}

/**
 * Enlace a una tarea: un clic normal abre la ventana emergente; Ctrl/Cmd+clic o
 * clic central siguen abriendo la ficha completa en otra pestaña.
 */
export function EnlaceTarea({ id, className, title, children }: { id: number; className?: string; title?: string; children: ReactNode }) {
  const modal = useModalTarea();
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (!modal || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    modal.abrir(id);
  }
  return (
    <a href={`/tareas/${id}`} onClick={onClick} className={className} title={title}>
      {children}
    </a>
  );
}

function Dato({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
      <dd className="truncate text-sm text-slate-800">{v || "—"}</dd>
    </div>
  );
}

function Modal({ id, cerrar }: { id: number; cerrar: () => void }) {
  const [datos, setDatos] = useState<ResumenTarea | null | undefined>(undefined);
  const [nota, setNota] = useState("");
  const [guardandoNota, iniciarNota] = useTransition();

  const cargar = useCallback(() => {
    resumenTarea(id)
      .then(setDatos)
      .catch(() => setDatos(null));
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
    };
  }, [cerrar]);

  function enviarNota(e: React.FormEvent) {
    e.preventDefault();
    if (!nota.trim()) return;
    iniciarNota(async () => {
      if (await agregarNotaRapida(id, nota)) {
        setNota("");
        cargar();
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-slate-900/40 p-3 sm:p-8"
      onMouseDown={(e) => e.target === e.currentTarget && cerrar()}
      role="dialog"
      aria-modal="true"
    >
      <div className="tarjeta w-full max-w-2xl shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">
              #{id}
              {datos?.padre && <> · Subtarea de <Link href={`/tareas/${datos.padre.id}`} className="enlace" onClick={cerrar}>{datos.padre.titulo}</Link></>}
            </div>
            <h2 className="text-base font-bold leading-snug">{datos?.titulo ?? (datos === null ? "No se encontró la tarea" : "Cargando…")}</h2>
          </div>
          <button type="button" onClick={cerrar} className="-mr-1 rounded-md px-2 py-0.5 text-lg leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cerrar">
            ×
          </button>
        </div>

        {datos && (
          <div className="space-y-4 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <InsigniaImportancia importancia={datos.importancia} />
              <ChipPlazo t={datos} />
              <PuntoTipo nombre={datos.tipoNombre} color={datos.tipoColor} />
              <InsigniaBarrio codigo={datos.barrioCodigo} nombre={datos.barrioNombre} color={datos.barrioColor} />
              {datos.esNudo && <span className="rounded bg-violet-100 px-1.5 text-[11px] font-bold text-violet-800">NUDO</span>}
              {datos.bloqueada && <span className="rounded bg-orange-100 px-1.5 text-[11px] font-bold text-orange-800">BLOQUEADA</span>}
              {datos.etiquetas.map((e) => (
                <span key={e} className="rounded bg-slate-100 px-1.5 text-xs text-slate-600">#{e}</span>
              ))}
            </div>

            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Estado</div>
              <BotonesEstado tareaId={id} estado={datos.estado} alCambiar={cargar} />
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Dato k="Tema" v={datos.tema} />
              <Dato k="Responsable" v={datos.responsableNombre} />
              <Dato k="Dirección" v={datos.direccion} />
              <Dato k="Ingreso" v={formatoFecha(datos.fechaIngreso)} />
              <Dato k="Fecha de término" v={formatoFecha(datos.fechaTermino)} />
              <Dato k="Subtareas" v={datos.subtareas ? `${datos.subtareas - datos.subtareasAbiertas}/${datos.subtareas} cerradas` : null} />
            </dl>

            {datos.descripcion && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Descripción</div>
                <p className="line-clamp-5 whitespace-pre-wrap text-sm text-slate-800">{datos.descripcion}</p>
              </div>
            )}

            {datos.contrapartes.length > 0 && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Contrapartes</div>
                <p className="text-sm text-slate-800">{datos.contrapartes.map((c) => [c.area, c.nombre].filter(Boolean).join(" – ")).join(" · ")}</p>
              </div>
            )}

            <div>
              <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Seguimiento</div>
              <form onSubmit={enviarNota} className="mb-2 flex gap-2">
                <input value={nota} onChange={(e) => setNota(e.target.value)} className="campo py-1.5" placeholder="Agregar una nota rápida…" />
                <button className="btn-secundario py-1.5" disabled={guardandoNota || !nota.trim()}>{guardandoNota ? "…" : "Agregar"}</button>
              </form>
              {datos.notas.length === 0 ? (
                <p className="text-xs text-slate-400">Sin notas todavía.</p>
              ) : (
                <ul className="space-y-1.5">
                  {datos.notas.map((n) => (
                    <li key={n.id} className="rounded-md bg-slate-50 px-2.5 py-1.5 text-sm">
                      <div className="text-[11px] text-slate-400">{n.autor ?? "—"} · {formatoFechaHora(n.creadoEn)}</div>
                      <p className="line-clamp-3 whitespace-pre-wrap text-slate-800">{n.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-4 py-3">
          <button type="button" onClick={cerrar} className="btn-secundario py-1.5">Cerrar</button>
          {datos && <Link href={`/tareas/${id}/editar`} onClick={cerrar} className="btn-secundario py-1.5">Editar</Link>}
          <Link href={`/tareas/${id}`} onClick={cerrar} className="btn-primario py-1.5">Abrir ficha completa →</Link>
        </div>
      </div>
    </div>
  );
}

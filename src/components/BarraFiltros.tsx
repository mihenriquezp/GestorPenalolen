"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ESTADOS, IMPORTANCIAS } from "@/lib/constantes";

type Opcion = { id: number; nombre: string };

export function BarraFiltros({
  barrios,
  tipos,
  usuarios,
  etiquetas,
  ordenes,
  ocultar = [],
}: {
  barrios: { codigo: string; nombre: string }[];
  tipos: Opcion[];
  usuarios: Opcion[];
  etiquetas: Opcion[];
  ordenes: { valor: string; etiqueta: string }[];
  ocultar?: string[];
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const val = (k: string) => sp.get(k) ?? "";

  function cambiar(k: string, v: string) {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.push(`?${p.toString()}`);
  }

  const sel = (k: string, etiqueta: string, opciones: { v: string; t: string }[], vacio = "Todos") =>
    ocultar.includes(k) ? null : (
      <label className="min-w-36 flex-1">
        <span className="etiqueta-campo">{etiqueta}</span>
        <select className="campo" value={val(k)} onChange={(e) => cambiar(k, e.target.value)}>
          <option value="">{vacio}</option>
          {opciones.map((o) => (
            <option key={o.v} value={o.v}>{o.t}</option>
          ))}
        </select>
      </label>
    );

  return (
    <div className="tarjeta mb-4 space-y-3 p-4" data-tour="filtros">
      <div className="flex flex-wrap gap-3">
        <form
          className="min-w-56 flex-[2]"
          onSubmit={(e) => {
            e.preventDefault();
            cambiar("q", String(new FormData(e.currentTarget).get("q") ?? ""));
          }}
        >
          <span className="etiqueta-campo">Buscar</span>
          <input name="q" defaultValue={val("q")} className="campo" placeholder="Título, tema, descripción o dirección…" />
        </form>
        {sel("orden", "Ordenar por", ordenes.map((o) => ({ v: o.valor, t: o.etiqueta })), "Tiempo para el plazo")}
      </div>
      <div className="flex flex-wrap gap-3">
        {sel(
          "estado",
          "Estado",
          [
            { v: "cerradas", t: "Solo cerradas" },
            { v: "todas", t: "Todas (abiertas y cerradas)" },
            ...ESTADOS.map((e) => ({ v: e.valor, t: e.etiqueta })),
          ],
          "Abiertas",
        )}
        {sel("plazo", "Plazo", [
          { v: "vencidas", t: "Vencidas" },
          { v: "por_vencer", t: "Por vencer" },
          { v: "en_plazo", t: "En plazo" },
          { v: "sin_plazo", t: "Sin plazo" },
          { v: "recientes", t: "Recién ingresadas (nuevas)" },
        ])}
        {sel("importancia", "Importancia", IMPORTANCIAS.map((i) => ({ v: i.valor, t: i.etiqueta })), "Todas")}
        {sel("barrio", "Barrio", [...barrios.map((b) => ({ v: b.codigo, t: b.nombre })), { v: "sin", t: "Sin barrio" }])}
        {sel("tipo", "Tipo", tipos.map((t) => ({ v: String(t.id), t: t.nombre })))}
        {sel("responsable", "Responsable", [
          { v: "yo", t: "Yo" },
          { v: "sin", t: "Sin responsable" },
          ...usuarios.map((u) => ({ v: String(u.id), t: u.nombre })),
        ])}
        {etiquetas.length > 0 && sel("etiqueta", "Etiqueta", etiquetas.map((e) => ({ v: String(e.id), t: e.nombre })), "Todas")}
        {!ocultar.includes("subtareas") && (
          <label className="flex items-end gap-2 pb-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={val("subtareas") === "si"}
              onChange={(e) => cambiar("subtareas", e.target.checked ? "si" : "")}
            />
            Incluir subtareas
          </label>
        )}
      </div>
    </div>
  );
}

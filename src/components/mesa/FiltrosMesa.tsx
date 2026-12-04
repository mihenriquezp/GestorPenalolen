"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ESTADOS } from "@/lib/constantes";

/** Filtros de la Mesa de seguridad (se guardan en la dirección de la página). */
export function FiltrosMesa({ barrios }: { barrios: { codigo: string; nombre: string }[] }) {
  const router = useRouter();
  const sp = useSearchParams();
  const val = (k: string) => sp.get(k) ?? "";

  function cambiar(k: string, v: string) {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.push(`?${p.toString()}`);
  }

  const sel = (k: string, etiqueta: string, opciones: { v: string; t: string }[], vacio: string) => (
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
    <div className="tarjeta mb-4 flex flex-wrap gap-3 p-4">
      <form
        className="min-w-56 flex-[2]"
        onSubmit={(e) => {
          e.preventDefault();
          cambiar("q", String(new FormData(e.currentTarget).get("q") ?? ""));
        }}
      >
        <span className="etiqueta-campo">Buscar</span>
        <input name="q" defaultValue={val("q")} className="campo" placeholder="Tema, acción, dirección o seguimiento…" />
      </form>
      {sel(
        "estado",
        "Estado",
        [{ v: "cerradas", t: "Solo cerrados" }, { v: "todas", t: "Todos" }, ...ESTADOS.map((e) => ({ v: e.valor, t: e.etiqueta }))],
        "Abiertos",
      )}
      {sel("sector", "Sector", [...barrios.map((b) => ({ v: b.codigo, t: b.nombre })), { v: "sin", t: "Sin sector" }], "Todos")}
      {sel("orden", "Ordenar por", [{ v: "antiguos", t: "Más antiguos primero" }, { v: "tema", t: "Tema (A-Z)" }], "Más recientes primero")}
    </div>
  );
}

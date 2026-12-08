"use client";

import { useRouter, useSearchParams } from "next/navigation";

/** Filtros de la Mesa de seguridad: pestañas por estado + búsqueda, sector y orden. */
export function FiltrosMesa({
  barrios,
  conteo,
}: {
  barrios: { codigo: string; nombre: string }[];
  conteo: { abiertas: number; cerradas: number; todas: number };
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

  const estadoActual = ["cerradas", "todas"].includes(val("estado")) ? val("estado") : "";
  const pestanas = [
    { v: "", t: "Pendientes", n: conteo.abiertas },
    { v: "cerradas", t: "Cerrados", n: conteo.cerradas },
    { v: "todas", t: "Todos", n: conteo.todas },
  ];

  return (
    <div className="mb-5 space-y-3">
      <div className="flex gap-1 rounded-xl bg-slate-200/70 p-1 sm:inline-flex" role="tablist">
        {pestanas.map((p) => (
          <button
            key={p.v}
            type="button"
            role="tab"
            aria-selected={estadoActual === p.v}
            onClick={() => cambiar("estado", p.v)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition sm:flex-none ${
              estadoActual === p.v ? "bg-white text-marca-900 shadow" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {p.t}
            <span className={`rounded-full px-1.5 text-xs ${estadoActual === p.v ? "bg-marca-50 text-marca-700" : "bg-slate-300/60"}`}>{p.n}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <form
          className="min-w-56 flex-[2]"
          onSubmit={(e) => {
            e.preventDefault();
            cambiar("q", String(new FormData(e.currentTarget).get("q") ?? ""));
          }}
        >
          <input name="q" defaultValue={val("q")} className="campo" placeholder="🔎 Buscar por tema, dirección o seguimiento…" aria-label="Buscar" />
        </form>
        <select className="campo min-w-36 flex-1" aria-label="Macrosector" value={val("sector")} onChange={(e) => cambiar("sector", e.target.value)}>
          <option value="">Todos los macrosectores</option>
          {barrios.map((b) => <option key={b.codigo} value={b.codigo}>{b.nombre}</option>)}
          <option value="sin">Sin macrosector</option>
        </select>
        <select className="campo min-w-36 flex-1" aria-label="Orden" value={val("orden")} onChange={(e) => cambiar("orden", e.target.value)}>
          <option value="">Mesas más recientes primero</option>
          <option value="antiguos">Mesas más antiguas primero</option>
          <option value="tema">Tema (A-Z)</option>
        </select>
      </div>
    </div>
  );
}

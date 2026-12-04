import { infoEstado, infoImportancia } from "@/lib/constantes";
import { semaforo, textoPlazo } from "@/lib/fechas";

export function InsigniaEstado({ estado }: { estado: string }) {
  const e = infoEstado(estado);
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${e.color}`}>
      {e.etiqueta}
    </span>
  );
}

export function InsigniaImportancia({ importancia }: { importancia: string }) {
  const i = infoImportancia(importancia);
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${i.color}`}>
      {i.etiqueta}
    </span>
  );
}

const COLORES_SEMAFORO = {
  vencida: "bg-rose-600 text-white",
  por_vencer: "bg-amber-400 text-amber-950",
  en_plazo: "bg-emerald-100 text-emerald-800",
  sin_plazo: "bg-slate-100 text-slate-500",
  cerrada: "bg-slate-100 text-slate-500",
};

export function ChipPlazo({ t }: { t: { estado: string; fechaTermino: string | null; fechaCierre?: string | null } }) {
  const s = semaforo(t);
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${COLORES_SEMAFORO[s]}`}>
      {textoPlazo(t)}
    </span>
  );
}

export function InsigniaBarrio({ codigo, nombre, color }: { codigo: string | null; nombre: string | null; color: string | null }) {
  if (!codigo) return null;
  return (
    <span
      title={nombre ?? ""}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold"
      style={{ background: (color ?? "#64748b") + "1f", color: color ?? "#334155" }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color ?? "#64748b" }} />
      {nombre}
    </span>
  );
}

export function PuntoTipo({ nombre, color }: { nombre: string | null; color: string | null }) {
  if (!nombre) return null;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-slate-600">
      <span className="h-2 w-2 rounded-sm" style={{ background: color ?? "#64748b" }} />
      {nombre}
    </span>
  );
}

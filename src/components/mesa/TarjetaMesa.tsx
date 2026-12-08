import Link from "next/link";
import { InsigniaBarrio } from "@/components/Insignias";
import { formatoFecha } from "@/lib/fechas";
import { SelectorEstadoMesa } from "./SelectorEstadoMesa";
import { TextoConEnlaces } from "./TextoConEnlaces";

export type FilaMesa = {
  id: number;
  fecha: string | null;
  tema: string;
  accion: string | null;
  sector: string | null;
  direccion: string | null;
  descripcion: string | null;
  seguimiento: string | null;
  estado: string;
  fechaCierre: string | null;
  barrioCodigo: string | null;
  barrioNombre: string | null;
  barrioColor: string | null;
};

function Bloque({ titulo, texto, destacado }: { titulo: string; texto: string | null; destacado?: boolean }) {
  if (!texto) return null;
  return (
    <div className={destacado ? "rounded-md border-l-4 border-acento-500 bg-orange-50 px-3 py-2" : ""}>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{titulo}</div>
      <p className="relative z-10 text-sm text-slate-700">
        <TextoConEnlaces texto={texto} />
      </p>
    </div>
  );
}

/** Un tema de la Mesa de seguridad, con cada dato rotulado. Toda la tarjeta lleva a editar. */
export function TarjetaMesa({ t, mostrarFecha = true }: { t: FilaMesa; mostrarFecha?: boolean }) {
  const sinDetalle = !t.accion && !t.descripcion && !t.seguimiento;
  return (
    <article className="tarjeta relative flex flex-col gap-3 p-4 transition hover:ring-2 hover:ring-marca-100">
      <div>
        <h3 className="text-base font-semibold leading-snug text-slate-900">
          <Link href={`/mesa-seguridad/${t.id}`} className="after:absolute after:inset-0 hover:text-marca-500">
            {t.tema}
          </Link>
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          {mostrarFecha && <span>📅 {t.fecha ? formatoFecha(t.fecha) : "Sin fecha"}</span>}
          {t.barrioCodigo ? (
            <InsigniaBarrio codigo={t.barrioCodigo} nombre={t.barrioNombre} color={t.barrioColor} />
          ) : t.sector ? (
            <span className="rounded bg-slate-100 px-1.5 text-slate-600">{t.sector}</span>
          ) : (
            <span className="text-slate-400">Sin macrosector</span>
          )}
          {t.direccion && <span>📍 {t.direccion}</span>}
        </div>
      </div>

      {sinDetalle ? (
        <p className="text-sm italic text-slate-400">Sin detalle todavía.</p>
      ) : (
        <div className="space-y-2">
          <Bloque titulo="Qué pasa / acción" texto={t.accion} />
          <Bloque titulo="Detalle" texto={t.descripcion} />
          <Bloque titulo="Seguimiento" texto={t.seguimiento} destacado />
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-500">
          Estado:
          <SelectorEstadoMesa id={t.id} estado={t.estado} />
          {t.fechaCierre && <span className="text-slate-400">cerrado el {formatoFecha(t.fechaCierre)}</span>}
        </div>
        <span className="text-xs font-medium text-marca-500">Ver y editar →</span>
      </div>
    </article>
  );
}

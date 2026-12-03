import { MESES_LARGOS } from "@/lib/fechas";

const ENTRADA = "#257de0";
const SALIDA = "#f47230";

function etiquetaPeriodo(p: string, unidad: "month" | "week") {
  const [a, m, d] = p.split("-");
  if (unidad === "month") return `${MESES_LARGOS[Number(m) - 1].slice(0, 3)} ${a.slice(2)}`;
  return `${Number(d)}/${Number(m)}`;
}

/** Barras agrupadas: requerimientos que entran vs. salen por período. */
export function GraficoFlujo({ datos, unidad }: { datos: { periodo: string; entradas: number; salidas: number; aTiempo: number }[]; unidad: "month" | "week" }) {
  if (!datos.length) return <p className="py-8 text-center text-sm text-slate-500">Sin datos en el período.</p>;
  const max = Math.max(1, ...datos.map((d) => Math.max(d.entradas, d.salidas)));
  const alto = 200;
  const anchoGrupo = 34;
  const ancho = Math.max(datos.length * anchoGrupo, 300);
  const marcas = [0, Math.round(max / 2), max];
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-slate-600">
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ENTRADA }} /> Entradas (ingresos)</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SALIDA }} /> Salidas (cierres)</span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${ancho + 36} ${alto + 30}`} width={ancho + 36} height={alto + 30} className="text-slate-400">
          {marcas.map((m) => {
            const y = alto - (m / max) * alto + 4;
            return (
              <g key={m}>
                <line x1={30} x2={ancho + 36} y1={y} y2={y} stroke="currentColor" strokeOpacity={0.25} />
                <text x={26} y={y + 3} textAnchor="end" fontSize={10} fill="#64748b">{m}</text>
              </g>
            );
          })}
          {datos.map((d, i) => {
            const x = 34 + i * anchoGrupo;
            const he = (d.entradas / max) * alto;
            const hs = (d.salidas / max) * alto;
            return (
              <g key={d.periodo}>
                <rect x={x} y={alto - he + 4} width={13} height={he} rx={3} fill={ENTRADA}>
                  <title>{`${etiquetaPeriodo(d.periodo, unidad)}: ${d.entradas} entradas`}</title>
                </rect>
                <rect x={x + 15} y={alto - hs + 4} width={13} height={hs} rx={3} fill={SALIDA}>
                  <title>{`${etiquetaPeriodo(d.periodo, unidad)}: ${d.salidas} salidas (${d.aTiempo} resueltas a tiempo)`}</title>
                </rect>
                <rect x={x - 2} y={0} width={anchoGrupo} height={alto + 4} fill="transparent">
                  <title>{`${etiquetaPeriodo(d.periodo, unidad)}\nEntradas: ${d.entradas}\nSalidas: ${d.salidas}\nResueltas a tiempo: ${d.aTiempo}`}</title>
                </rect>
                <text x={x + 14} y={alto + 20} textAnchor="middle" fontSize={10} fill="#64748b">{etiquetaPeriodo(d.periodo, unidad)}</text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/** Medidor de nivel de servicio (0–100 %). */
export function Medidor({ valor }: { valor: number | null }) {
  if (valor == null) return <span className="text-xs text-slate-400">sin datos</span>;
  const pct = Math.round(valor * 100);
  const color = pct >= 80 ? "#008a17" : pct >= 60 ? "#f2a600" : "#dc2626";
  return (
    <div className="flex items-center gap-2" title={`${pct} % a tiempo`}>
      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="w-10 text-right text-xs font-semibold tabular-nums text-slate-700">{pct} %</span>
    </div>
  );
}

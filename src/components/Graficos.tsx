import { MESES_LARGOS } from "@/lib/fechas";

const ENTRADA = "#0450c0";
const SALIDA = "#ff8500";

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
  const pasoEtiqueta = Math.max(1, Math.ceil(datos.length / 8));
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-slate-600">
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: ENTRADA }} /> Entradas (ingresos)</span>
        <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: SALIDA }} /> Salidas (cierres)</span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${ancho + 36} ${alto + 30}`} className="h-auto w-full text-slate-400" style={{ minWidth: Math.min(ancho + 36, datos.length * 26 + 36), maxHeight: 320 }} role="img" aria-label="Entradas y cierres por período">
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
                {i % pasoEtiqueta === 0 && <text x={x + 14} y={alto + 20} textAnchor="middle" fontSize={10} fill="#64748b">{etiquetaPeriodo(d.periodo, unidad)}</text>}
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

export const COLOR = {
  azul: "#0450c0",
  marino: "#222858",
  naranjo: "#ff8500",
  verde: "#008a17",
  ambar: "#f2a600",
  rojo: "#dc2626",
  gris: "#94a3b8",
};
/** Escala de un solo tono (claro → oscuro) para tramos de más a menos reciente. */
export const ESCALA_AZUL = ["#9ec0f0", "#5b8fe0", "#0450c0", "#222858"];
export const ESCALA_ATRASO = ["#fdc98a", "#ff8500", "#d9480f", "#8f2a0a"];

const fmt = (n: number) => n.toLocaleString("es-CL");

function Leyenda({ series }: { series: { nombre: string; color: string }[] }) {
  return (
    <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {series.map((s) => (
        <span key={s.nombre} className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /> {s.nombre}
        </span>
      ))}
    </div>
  );
}

/** Barras horizontales por tramo (p. ej. antigüedad), con la cifra al lado de cada barra. */
export function BarrasTramos({ datos, colores, sufijo = "tareas" }: { datos: { tramo: string; n: number }[]; colores: string[]; sufijo?: string }) {
  const total = datos.reduce((a, d) => a + d.n, 0);
  if (!total) return <p className="py-6 text-center text-sm text-slate-500">No hay tareas en estos tramos.</p>;
  const max = Math.max(...datos.map((d) => d.n));
  return (
    <div className="space-y-2.5">
      {datos.map((d, i) => {
        const pct = Math.round((d.n / total) * 100);
        return (
          <div key={d.tramo} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-2 text-sm" title={`${d.tramo}: ${d.n} ${sufijo} (${pct} %)`}>
            <span className="text-slate-600">{d.tramo}</span>
            <div className="h-5 rounded bg-slate-100">
              <div className="h-full rounded" style={{ width: `${(d.n / max) * 100}%`, minWidth: d.n ? 4 : 0, background: colores[i] }} />
            </div>
            <span className="text-right tabular-nums text-slate-800">
              <b>{fmt(d.n)}</b> <span className="text-xs text-slate-500">{pct} %</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

type Serie = { clave: string; nombre: string; color: string };

/** Barras horizontales apiladas: una fila por grupo, segmentos por serie y total al final. */
export function BarrasApiladas({
  filas,
  series,
  enlace,
}: {
  filas: { clave: string; nombre: string; valores: Record<string, number> }[];
  series: Serie[];
  enlace?: (clave: string) => string | null;
}) {
  if (!filas.length) return <p className="py-6 text-center text-sm text-slate-500">Sin datos.</p>;
  const totales = filas.map((f) => series.reduce((a, s) => a + (f.valores[s.clave] ?? 0), 0));
  const max = Math.max(1, ...totales);
  return (
    <div>
      <Leyenda series={series} />
      <div className="space-y-2">
        {filas.map((f, i) => {
          const detalle = series.map((s) => `${s.nombre}: ${f.valores[s.clave] ?? 0}`).join("\n");
          const href = enlace?.(f.clave);
          const nombre = href ? <a href={href} className="enlace">{f.nombre}</a> : f.nombre;
          return (
            <div key={f.clave} className="grid grid-cols-[minmax(0,7.5rem)_1fr_2.5rem] items-center gap-2 text-sm sm:grid-cols-[minmax(0,11rem)_1fr_2.5rem]" title={`${f.nombre}\n${detalle}`}>
              <span className="truncate text-slate-700">{nombre}</span>
              <div className="flex h-5 gap-0.5" style={{ width: `${(totales[i] / max) * 100}%`, minWidth: totales[i] ? 4 : 0 }}>
                {series.map((s) => {
                  const v = f.valores[s.clave] ?? 0;
                  if (!v) return null;
                  return <div key={s.clave} className="h-full first:rounded-l last:rounded-r" style={{ flexGrow: v, flexBasis: 0, background: s.color }} />;
                })}
              </div>
              <span className="text-right font-semibold tabular-nums text-slate-800">{fmt(totales[i])}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Una sola barra 100 % dividida por partes (p. ej. resultado de los cierres). */
export function BarraPartes({ partes }: { partes: { nombre: string; n: number; color: string }[] }) {
  const total = partes.reduce((a, p) => a + p.n, 0);
  if (!total) return <p className="py-6 text-center text-sm text-slate-500">Aún no hay tareas cerradas en el período.</p>;
  return (
    <div>
      <div className="flex h-7 gap-0.5">
        {partes.filter((p) => p.n).map((p) => (
          <div key={p.nombre} className="h-full first:rounded-l last:rounded-r" style={{ flexGrow: p.n, flexBasis: 0, background: p.color }} title={`${p.nombre}: ${p.n} (${Math.round((p.n / total) * 100)} %)`} />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
        {partes.map((p) => (
          <div key={p.nombre}>
            <div className="flex items-center gap-1 text-xs text-slate-600">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} /> {p.nombre}
            </div>
            <div className="font-semibold tabular-nums text-slate-800">
              {fmt(p.n)} <span className="text-xs font-normal text-slate-500">{Math.round((p.n / total) * 100)} %</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Línea de porcentaje por período (0–100 %), con meta opcional. */
export function LineaPorcentaje({
  datos,
  unidad,
  meta = 0.8,
}: {
  datos: { periodo: string; valor: number | null; n: number }[];
  unidad: "month" | "week";
  meta?: number;
}) {
  const puntos = datos.filter((d) => d.valor != null);
  if (!puntos.length) return <p className="py-8 text-center text-sm text-slate-500">Aún no hay tareas resueltas con fechas reales en el período.</p>;
  const W = 600;
  const H = 180;
  const izq = 34;
  const der = 10;
  const paso = datos.length > 1 ? (W - izq - der) / (datos.length - 1) : 0;
  const x = (i: number) => (datos.length > 1 ? izq + i * paso : (W + izq) / 2);
  const y = (v: number) => 8 + (1 - v) * (H - 16);
  const segmentos: string[] = [];
  let actual = "";
  datos.forEach((d, i) => {
    if (d.valor == null) {
      if (actual) segmentos.push(actual);
      actual = "";
    } else actual += `${actual ? "L" : "M"}${x(i).toFixed(1)},${y(d.valor).toFixed(1)}`;
  });
  if (actual) segmentos.push(actual);
  const cadaCuanto = Math.max(1, Math.ceil(datos.length / 8));
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="h-auto w-full" role="img" aria-label="Porcentaje de tareas resueltas a tiempo por período">
      {[0, 0.5, 1].map((m) => (
        <g key={m}>
          <line x1={izq} x2={W - der} y1={y(m)} y2={y(m)} stroke="#e2e8f0" />
          <text x={izq - 4} y={y(m) + 4} textAnchor="end" fontSize={11} fill="#64748b">{Math.round(m * 100)} %</text>
        </g>
      ))}
      <line x1={izq} x2={W - der} y1={y(meta)} y2={y(meta)} stroke={COLOR.verde} strokeDasharray="4 4" />
      <text x={W - der} y={y(meta) - 4} textAnchor="end" fontSize={11} fill="#166534">meta {Math.round(meta * 100)} %</text>
      {segmentos.map((d, i) => <path key={i} d={d} fill="none" stroke={COLOR.azul} strokeWidth={2} />)}
      {datos.map((d, i) => (
        <g key={d.periodo}>
          {d.valor != null && (
            <circle cx={x(i)} cy={y(d.valor)} r={4} fill={COLOR.azul} stroke="#fff" strokeWidth={2}>
              <title>{`${etiquetaPeriodo(d.periodo, unidad)}: ${Math.round(d.valor * 100)} % a tiempo (${d.n} resueltas)`}</title>
            </circle>
          )}
          {i % cadaCuanto === 0 && (
            <text x={x(i)} y={H + 18} textAnchor={i === datos.length - 1 && datos.length > 1 ? "end" : i === 0 && datos.length > 1 ? "start" : "middle"} fontSize={11} fill="#64748b">{etiquetaPeriodo(d.periodo, unidad)}</text>
          )}
        </g>
      ))}
    </svg>
  );
}

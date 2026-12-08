import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Encabezado } from "@/components/Encabezado";
import { Medidor } from "@/components/Graficos";
import { requerirUsuario } from "@/lib/auth";
import { ESTADOS } from "@/lib/constantes";
import { hoy } from "@/lib/fechas";
import { indicadoresPor } from "@/lib/kpis";

export const dynamic = "force-dynamic";

const BARRA: Record<string, string> = {
  pendiente: "#f59e0b",
};

export default async function Barrios() {
  await requerirUsuario();
  const [conteos, kpis] = await Promise.all([
    db.execute(sql`
      SELECT coalesce(b.codigo,'sin') AS codigo, coalesce(b.nombre,'Sin macrosector') AS nombre, coalesce(b.color,'#64748b') AS color, coalesce(b.orden, 1000) AS orden,
        t.estado::text AS estado, count(t.id)::int AS n,
        count(t.id) FILTER (WHERE t.fecha_termino < ${hoy()} AND t.estado NOT IN ('resuelto','fallido','descartado'))::int AS vencidas
      FROM barrios b FULL OUTER JOIN tareas t ON t.barrio_id = b.id AND t.padre_id IS NULL
      WHERE t.id IS NULL OR t.padre_id IS NULL
      GROUP BY 1,2,3,4,5`),
    indicadoresPor("barrio", {}),
  ]);
  const porBarrio = new Map<string, { nombre: string; color: string; orden: number; estados: Record<string, number>; vencidas: number }>();
  for (const r of conteos as unknown as { codigo: string; nombre: string; color: string; orden: number; estado: string | null; n: number; vencidas: number }[]) {
    const b = porBarrio.get(r.codigo) ?? { nombre: r.nombre, color: r.color, orden: Number(r.orden), estados: {}, vencidas: 0 };
    if (r.estado) b.estados[r.estado] = Number(r.n);
    b.vencidas += Number(r.vencidas);
    porBarrio.set(r.codigo, b);
  }
  const kpi = new Map(kpis.map((k) => [k.clave === "—" ? "sin" : k.clave, k]));
  const lista = [...porBarrio.entries()].sort((a, b) => a[1].orden - b[1].orden || a[1].nombre.localeCompare(b[1].nombre));

  return (
    <>
      <Encabezado titulo="Vista por macrosector" bajada="Estado de la gestión en cada macrosector (territorios y temas transversales)." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {lista.map(([codigo, b]) => {
          const abiertas = ESTADOS.filter((e) => !e.cerrado).reduce((s, e) => s + (b.estados[e.valor] ?? 0), 0);
          const cerradas = ESTADOS.filter((e) => e.cerrado).reduce((s, e) => s + (b.estados[e.valor] ?? 0), 0);
          const k = kpi.get(codigo);
          return (
            <Link key={codigo} href={`/macrosectores/${codigo}`} className="tarjeta block p-4 hover:ring-2 hover:ring-marca-100">
              <div className="mb-3 flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: b.color }} />
                <h2 className="font-semibold">{b.nombre}</h2>
                {codigo !== "sin" && <span className="text-xs text-slate-400">{codigo}</span>}
              </div>
              <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                <div><div className="text-2xl font-bold">{abiertas}</div><div className="text-xs text-slate-500">abiertas</div></div>
                <div><div className={`text-2xl font-bold ${b.vencidas ? "text-rose-600" : ""}`}>{b.vencidas}</div><div className="text-xs text-slate-500">vencidas</div></div>
                <div><div className="text-2xl font-bold text-slate-400">{cerradas}</div><div className="text-xs text-slate-500">cerradas</div></div>
              </div>
              {abiertas > 0 && (
                <div className="mb-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
                  {ESTADOS.filter((e) => !e.cerrado && b.estados[e.valor]).map((e) => (
                    <div key={e.valor} title={`${e.etiqueta}: ${b.estados[e.valor]}`} style={{ flex: b.estados[e.valor], background: BARRA[e.valor] }} />
                  ))}
                </div>
              )}
              <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                {ESTADOS.filter((e) => !e.cerrado && b.estados[e.valor]).map((e) => (
                  <span key={e.valor} className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-sm" style={{ background: BARRA[e.valor] }} />
                    {e.etiqueta} {b.estados[e.valor]}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>Nivel de servicio</span>
                <Medidor valor={k?.nivelServicio ?? null} />
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

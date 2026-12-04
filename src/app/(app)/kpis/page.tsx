import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { GraficoFlujo, Medidor } from "@/components/Graficos";
import { MapaTareas } from "@/components/mapa";
import { requerirUsuario } from "@/lib/auth";
import { flujo, indicadoresGenerales, indicadoresPor, type FiltroKpi, type GrupoKpi } from "@/lib/kpis";
import { catalogos } from "@/lib/tareas";
import { hoy, sumarDias } from "@/lib/fechas";

export const dynamic = "force-dynamic";

function Cifra({ valor, texto, nota, color = "text-slate-900" }: { valor: string; texto: string; nota?: string; color?: string }) {
  return (
    <div className="tarjeta p-4">
      <div className={`text-3xl font-bold tabular-nums ${color}`}>{valor}</div>
      <div className="text-sm font-medium text-slate-700">{texto}</div>
      {nota && <div className="mt-1 text-xs text-slate-500">{nota}</div>}
    </div>
  );
}

const dias = (n: number | null) => (n == null ? "—" : `${n.toFixed(1).replace(".", ",")} d`);

function TablaGrupos({ titulo, filas }: { titulo: string; filas: GrupoKpi[] }) {
  return (
    <section className="tarjeta overflow-hidden">
      <h2 className="border-b border-slate-100 px-4 py-3 font-semibold">{titulo}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2"></th>
              <th className="px-2 py-2 text-right">Total</th>
              <th className="px-2 py-2 text-right">Abiertas</th>
              <th className="px-2 py-2 text-right">Vencidas</th>
              <th className="px-2 py-2 text-right">Resueltas</th>
              <th className="px-2 py-2 text-right">Fallidas</th>
              <th className="px-2 py-2 text-right">Días prom.</th>
              <th className="px-4 py-2">Nivel de servicio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filas.map((f) => (
              <tr key={f.clave}>
                <td className="max-w-56 truncate px-4 py-2 font-medium">
                  {f.color && <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: f.color }} />}
                  {f.nombre}
                </td>
                <td className="px-2 py-2 text-right tabular-nums">{f.total}</td>
                <td className="px-2 py-2 text-right tabular-nums">{f.abiertas}</td>
                <td className={`px-2 py-2 text-right tabular-nums ${f.abiertasVencidas ? "font-semibold text-rose-600" : ""}`}>{f.abiertasVencidas}</td>
                <td className="px-2 py-2 text-right tabular-nums">{f.resueltas}</td>
                <td className="px-2 py-2 text-right tabular-nums">{f.fallidas}</td>
                <td className="px-2 py-2 text-right tabular-nums">{dias(f.diasResolucion)}</td>
                <td className="px-4 py-2"><Medidor valor={f.nivelServicio} /></td>
              </tr>
            ))}
            {filas.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">Sin datos.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function Kpis({ searchParams }: { searchParams: Promise<FiltroKpi & { unidad?: string }> }) {
  await requerirUsuario();
  const sp = await searchParams;
  const f: FiltroKpi = { desde: sp.desde ?? sumarDias(hoy(), -365), hasta: sp.hasta, tipo: sp.tipo, barrio: sp.barrio };
  const unidad = sp.unidad === "week" ? "week" : "month";
  const [g, porBarrio, porTipo, porTema, porResp, porEtiqueta, fl, cat] = await Promise.all([
    indicadoresGenerales(f),
    indicadoresPor("barrio", f),
    indicadoresPor("tipo", f),
    indicadoresPor("tema", f, 15),
    indicadoresPor("responsable", f, 15),
    indicadoresPor("etiqueta", f, 15),
    flujo(f, unidad),
    catalogos(),
  ]);

  const kpiBarrio = new Map(porBarrio.map((b) => [b.clave, b]));
  const barriosMapa = cat.barrios.map((b) => {
    const k = kpiBarrio.get(b.codigo);
    return {
      codigo: b.codigo,
      nombre: b.nombre,
      color: b.color,
      geometria: b.geometria,
      relleno: k?.total ? k.abiertasVencidas / Math.max(1, k.abiertas) : 0,
      resumen: k
        ? `${k.total} tareas · ${k.abiertas} abiertas · ${k.abiertasVencidas} vencidas · servicio ${k.nivelServicio == null ? "—" : Math.round(k.nivelServicio * 100) + " %"}`
        : "Sin tareas",
    };
  });
  const hayGeometria = cat.barrios.some((b) => b.geometria);

  return (
    <>
      <Encabezado titulo="Indicadores" bajada="Nivel de servicio, flujo de requerimientos y desempeño por tema y territorio. Considera tareas principales (sin subtareas) según su fecha de ingreso." />
      <form className="tarjeta mb-4 flex flex-wrap items-end gap-3 p-4">
        <label><span className="etiqueta-campo">Ingreso desde</span><input type="date" name="desde" defaultValue={f.desde} className="campo" /></label>
        <label><span className="etiqueta-campo">Hasta</span><input type="date" name="hasta" defaultValue={f.hasta} className="campo" /></label>
        <label><span className="etiqueta-campo">Tipo</span>
          <select name="tipo" defaultValue={f.tipo ?? ""} className="campo"><option value="">Todos</option>{cat.tipos.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select>
        </label>
        <label><span className="etiqueta-campo">Barrio</span>
          <select name="barrio" defaultValue={f.barrio ?? ""} className="campo"><option value="">Todos</option>{cat.barrios.map((b) => <option key={b.id} value={b.codigo}>{b.nombre}</option>)}</select>
        </label>
        <label><span className="etiqueta-campo">Agrupar flujo por</span>
          <select name="unidad" defaultValue={unidad} className="campo"><option value="month">Mes</option><option value="week">Semana</option></select>
        </label>
        <button className="btn-primario">Aplicar</button>
      </form>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Cifra
          valor={g.nivelServicio == null ? "—" : `${Math.round(g.nivelServicio * 100)} %`}
          texto="Nivel de servicio"
          nota="Resueltas a tiempo sobre resueltas + fallidas + abiertas vencidas"
          color={g.nivelServicio == null ? "text-slate-400" : g.nivelServicio >= 0.8 ? "text-emerald-700" : g.nivelServicio >= 0.6 ? "text-amber-600" : "text-rose-600"}
        />
        <Cifra valor={String(g.total)} texto="Requerimientos" nota={`${g.abiertas} abiertos · ${g.descartadas} descartados`} />
        <Cifra valor={String(g.abiertasVencidas)} texto="Abiertas con plazo vencido" color="text-rose-600" />
        <Cifra valor={dias(g.diasResolucion)} texto="Tiempo medio de resolución" nota="Desde el ingreso hasta el cierre" />
        <Cifra valor={dias(g.diasLatencia)} texto="Demora en levantar el problema" nota="Desde el inicio real hasta el ingreso" />
      </div>

      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <section className="tarjeta p-4">
          <h2 className="mb-1 font-semibold">Entrada y salida de requerimientos</h2>
          <p className="mb-3 text-xs text-slate-500">
            Resueltas: {g.aTiempo} a tiempo · {g.tarde} fuera de plazo · {g.fallidas} fallidas
          </p>
          <GraficoFlujo datos={fl} unidad={unidad} />
        </section>
        <section className="tarjeta p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Mapa por barrio</h2>
            <Link href="/mapa" className="enlace text-sm">Ver mapa completo</Link>
          </div>
          {hayGeometria ? (
            <MapaTareas alto="h-72" puntos={[]} barrios={barriosMapa} />
          ) : (
            <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
              Aún no se cargan los polígonos de los barrios. Un administrador puede subirlos en <Link href="/admin/barrios" className="enlace">Barrios y mapa</Link>.
              Mientras tanto, la tabla por barrio de abajo muestra los indicadores territoriales.
            </p>
          )}
        </section>
      </div>

      <div className="space-y-4">
        <TablaGrupos titulo="Por barrio" filas={porBarrio} />
        <TablaGrupos titulo="Por tipo de tarea" filas={porTipo} />
        <TablaGrupos titulo="Por tema (15 con más tareas)" filas={porTema} />
        <TablaGrupos titulo="Por responsable" filas={porResp} />
        {porEtiqueta.length > 0 && <TablaGrupos titulo="Por etiqueta" filas={porEtiqueta} />}
      </div>
    </>
  );
}

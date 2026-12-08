import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import {
  BarraPartes,
  BarrasApiladas,
  BarrasTramos,
  COLOR,
  ESCALA_ATRASO,
  ESCALA_AZUL,
  GraficoFlujo,
  LineaPorcentaje,
  Medidor,
} from "@/components/Graficos";
import { MapaTareas } from "@/components/mapa";
import { requerirUsuario } from "@/lib/auth";
import {
  antiguedadPendientes,
  cargaPorResponsable,
  flujo,
  indicadoresGenerales,
  indicadoresPor,
  pendientesPorContraparte,
  reprogramaciones,
  tramosAtraso,
  trabadasPorNudo,
  type FiltroKpi,
  type GrupoKpi,
} from "@/lib/kpis";
import { catalogos } from "@/lib/tareas";
import { hoy, sumarDias } from "@/lib/fechas";

export const dynamic = "force-dynamic";

const dias = (n: number | null) => (n == null ? "—" : `${n.toFixed(1).replace(".", ",")} d`);
const pct = (n: number | null) => (n == null ? "—" : `${Math.round(n * 100)} %`);
const colorPct = (n: number | null) =>
  n == null ? "text-slate-400" : n >= 0.8 ? "text-emerald-700" : n >= 0.6 ? "text-amber-600" : "text-rose-600";

function Cifra({ valor, texto, nota, color = "text-slate-900" }: { valor: string; texto: string; nota?: string; color?: string }) {
  return (
    <div className="tarjeta p-3 sm:p-4">
      <div className={`text-2xl font-bold tabular-nums sm:text-3xl ${color}`}>{valor}</div>
      <div className="text-sm font-medium leading-tight text-slate-700">{texto}</div>
      {nota && <div className="mt-1 text-xs text-slate-500">{nota}</div>}
    </div>
  );
}

function Panel({ titulo, ayuda, children, extra }: { titulo: string; ayuda?: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <section className="tarjeta min-w-0 p-4">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="font-semibold">{titulo}</h3>
        {extra}
      </div>
      {ayuda && <p className="mb-3 text-xs text-slate-500">{ayuda}</p>}
      {children}
    </section>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{titulo}</h2>
      {children}
    </section>
  );
}

function TablaGrupos({ titulo, filas }: { titulo: string; filas: GrupoKpi[] }) {
  return (
    <section className="tarjeta overflow-hidden">
      <h3 className="border-b border-slate-100 px-4 py-3 font-semibold">{titulo}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2"></th>
              <th className="px-2 py-2 text-right">Total</th>
              <th className="px-2 py-2 text-right">Pendientes</th>
              <th className="px-2 py-2 text-right">Atrasadas</th>
              <th className="px-2 py-2 text-right">Resueltas</th>
              <th className="px-2 py-2 text-right">Fallidas</th>
              <th className="px-2 py-2 text-right" title="Mediana de días desde el ingreso hasta el cierre">Días (mediana)</th>
              <th className="px-4 py-2">Resueltas a tiempo</th>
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
                <td className="px-2 py-2 text-right tabular-nums">{dias(f.medianaResolucion)}</td>
                <td className="px-4 py-2"><Medidor valor={f.pctATiempo} /></td>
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
  const f: FiltroKpi = { desde: sp.desde ?? sumarDias(hoy(), -365), hasta: sp.hasta, barrio: sp.barrio, excel: sp.excel === "1" ? "1" : undefined };
  const unidad = sp.unidad === "week" ? "week" : "month";
  const [g, porBarrio, porTema, porResp, porEtiqueta, fl, cat, antig, atraso, carga, repro, trabadas, contrapartes] = await Promise.all([
    indicadoresGenerales(f),
    indicadoresPor("barrio", f),
    indicadoresPor("tema", f, 15),
    indicadoresPor("responsable", f, 15),
    indicadoresPor("etiqueta", f, 15),
    flujo(f, unidad),
    catalogos(),
    antiguedadPendientes(f),
    tramosAtraso(f),
    cargaPorResponsable(f),
    reprogramaciones(f),
    trabadasPorNudo(f),
    pendientesPorContraparte(f),
  ]);

  const pendientesHoy = antig.reduce((a, t) => a + t.n, 0);
  const atrasadasHoy = atraso.reduce((a, t) => a + t.n, 0);
  const entradas = fl.reduce((a, d) => a + d.entradas, 0);
  const salidas = fl.reduce((a, d) => a + d.salidas, 0);
  const balance = entradas - salidas;
  const nombreBarrio = f.barrio ? cat.barrios.find((b) => b.codigo === f.barrio)?.nombre : null;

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
        ? `${k.total} tareas · ${k.abiertas} pendientes · ${k.abiertasVencidas} atrasadas · a tiempo ${pct(k.pctATiempo)}`
        : "Sin tareas",
    };
  });
  const hayGeometria = cat.barrios.some((b) => b.geometria);

  return (
    <>
      <Encabezado
        titulo="Indicadores"
        bajada="Cómo vamos con los plazos, cuánta carga hay y dónde se traban las tareas. Solo tareas principales (sin subtareas)."
      />
      <form className="tarjeta mb-4 flex flex-wrap items-end gap-3 p-4">
        <label><span className="etiqueta-campo">Ingreso desde</span><input type="date" name="desde" defaultValue={f.desde} className="campo" /></label>
        <label><span className="etiqueta-campo">Hasta</span><input type="date" name="hasta" defaultValue={f.hasta} className="campo" /></label>
        <label><span className="etiqueta-campo">Macrosector</span>
          <select name="barrio" defaultValue={f.barrio ?? ""} className="campo"><option value="">Todos</option>{cat.barrios.map((b) => <option key={b.id} value={b.codigo}>{b.nombre}</option>)}</select>
        </label>
        <label><span className="etiqueta-campo">Agrupar por</span>
          <select name="unidad" defaultValue={unidad} className="campo"><option value="month">Mes</option><option value="week">Semana</option></select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
          <input type="checkbox" name="excel" value="1" defaultChecked={f.excel === "1"} className="h-4 w-4" />
          Incluir fechas estimadas del Excel
        </label>
        <button className="btn-primario">Aplicar</button>
      </form>

      {g.cerradasEstimadas > 0 && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {f.excel === "1" ? (
            <>Estás incluyendo {g.cerradasEstimadas} tareas cerradas del Excel. Al importarlas se supuso que se cerraron justo el día de vencimiento, así que el % a tiempo y los tiempos de resolución se ven mejores de lo que fueron.</>
          ) : (
            <>{g.cerradasEstimadas} tareas cerradas que vienen del Excel no cuentan en «resueltas a tiempo», «tiempo de resolución» ni «atraso de cerradas»: el Excel no traía sus fechas de ingreso y cierre, así que se estimaron al importar. Sí cuentan en todo lo demás.</>
          )}
        </p>
      )}

      <Seccion titulo="Plazos">
        <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cifra valor={pct(g.pctATiempo)} texto="Resueltas a tiempo" nota={`${g.aTiempo} de ${g.aTiempo + g.tarde} resueltas antes de su fecha de término`} color={colorPct(g.pctATiempo)} />
          <Cifra valor={dias(g.atrasoAbiertas)} texto="Atraso promedio de pendientes" nota={`${g.abiertasVencidas} pendientes pasadas de su fecha de término`} color={g.abiertasVencidas ? "text-rose-600" : "text-slate-900"} />
          <Cifra valor={dias(g.atrasoCerradas)} texto="Atraso promedio al cerrar" nota={`${g.cerradasTarde} se cerraron después de su fecha de término`} />
          <Cifra valor={dias(g.medianaResolucion)} texto="Tiempo de resolución (mediana)" nota={`Promedio ${dias(g.diasResolucion)}. La mediana no se deja llevar por pocos casos muy largos.`} />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel titulo="Resueltas a tiempo, por período" ayuda="Porcentaje de las tareas resueltas en cada período que se cerraron dentro de su plazo. La línea punteada es una meta de referencia de 80 %.">
            <LineaPorcentaje unidad={unidad} datos={fl.map((d) => ({ periodo: d.periodo, valor: d.resueltas ? d.aTiempo / d.resueltas : null, n: d.resueltas }))} />
          </Panel>
          <Panel titulo="Cómo terminan las tareas" ayuda="Tareas cerradas en el período según su resultado. Tasa de éxito = resueltas sobre todas las cerradas.">
            <div className="mb-3 text-3xl font-bold tabular-nums text-slate-900">{pct(g.tasaExito)} <span className="text-sm font-medium text-slate-600">tasa de éxito</span></div>
            <BarraPartes partes={[
              { nombre: "Resueltas", n: g.resueltas, color: COLOR.verde },
              { nombre: "Fallidas", n: g.fallidas, color: COLOR.rojo },
              { nombre: "Descartadas", n: g.descartadas, color: COLOR.gris },
            ]} />
          </Panel>
        </div>
      </Seccion>

      <Seccion titulo="Carga de trabajo">
        <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Cifra valor={String(pendientesHoy)} texto="Pendientes hoy" nota={nombreBarrio ? `En ${nombreBarrio}` : "Todas, sin importar la fecha de ingreso"} />
          <Cifra valor={String(atrasadasHoy)} texto="Pendientes atrasadas hoy" color={atrasadasHoy ? "text-rose-600" : "text-slate-900"} />
          <Cifra valor={String(entradas)} texto="Entraron en el período" />
          <Cifra
            valor={`${balance > 0 ? "+" : ""}${balance}`}
            texto={balance > 0 ? "Entran más de las que salen" : balance < 0 ? "Salen más de las que entran" : "Entran tantas como salen"}
            nota={`${salidas} cerradas en el período`}
            color={balance > 0 ? "text-rose-600" : "text-emerald-700"}
          />
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel titulo="Antigüedad de las pendientes" ayuda="Cuántos días llevan las tareas pendientes desde que ingresaron.">
            <BarrasTramos datos={antig} colores={ESCALA_AZUL} />
          </Panel>
          <Panel titulo="Pendientes atrasadas: cuánto se pasaron" ayuda="Días desde que venció su fecha de término.">
            <BarrasTramos datos={atraso} colores={ESCALA_ATRASO} />
          </Panel>
          <Panel titulo="Entradas y cierres" ayuda="Si las barras azules ganan seguido, la carga está creciendo.">
            <GraficoFlujo datos={fl} unidad={unidad} />
          </Panel>
          <Panel titulo="Carga por responsable" ayuda="Pendientes de cada persona hoy, según su plazo.">
            <BarrasApiladas
              filas={carga.map((c) => ({ clave: c.clave, nombre: c.nombre, valores: { atrasadas: c.atrasadas, porVencer: c.porVencer, enPlazo: c.enPlazo } }))}
              series={[
                { clave: "atrasadas", nombre: "Atrasadas", color: COLOR.rojo },
                { clave: "porVencer", nombre: "Vencen pronto", color: COLOR.ambar },
                { clave: "enPlazo", nombre: "En plazo", color: COLOR.azul },
              ]}
              enlace={(clave) => (clave === "—" ? null : `/tareas?responsable=${clave}&estado=abiertas`)}
            />
          </Panel>
        </div>
      </Seccion>

      <Seccion titulo="Coordinación">
        <div className="grid gap-4 xl:grid-cols-3">
          <Panel titulo="Reprogramaciones" ayuda="Veces que se movió la fecha de término de una tarea (se cuenta desde que existe el historial de cambios).">
            <div className="mb-3 grid grid-cols-3 gap-2">
              <div><div className="text-2xl font-bold tabular-nums">{repro.tareasReprogramadas}</div><div className="text-xs text-slate-600">tareas reprogramadas</div></div>
              <div><div className="text-2xl font-bold tabular-nums">{repro.tareasConsideradas ? Math.round((repro.tareasReprogramadas / repro.tareasConsideradas) * 100) : 0} %</div><div className="text-xs text-slate-600">del total</div></div>
              <div><div className="text-2xl font-bold tabular-nums">{dias(repro.diasPromedio)}</div><div className="text-xs text-slate-600">se alarga cada vez</div></div>
            </div>
            {repro.top.length > 0 ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {repro.top.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 py-1.5">
                    <Link href={`/tareas/${t.id}`} className="enlace truncate">{t.titulo}</Link>
                    <span className="shrink-0 text-xs text-slate-600">{t.veces} {t.veces === 1 ? "vez" : "veces"} · +{t.dias} d</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Ninguna tarea ha cambiado su fecha de término todavía.</p>
            )}
          </Panel>
          <Panel titulo="Trabadas por una tarea nudo" ayuda="Pendientes que esperan que se cierre otra tarea, y cuántos días llevan así.">
            {trabadas.length ? (
              <ul className="divide-y divide-slate-100 text-sm">
                {trabadas.map((t) => (
                  <li key={`${t.id}-${t.nudoId}`} className="py-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/tareas/${t.id}`} className="enlace truncate">{t.titulo}</Link>
                      <span className={`shrink-0 text-xs font-semibold tabular-nums ${t.dias > 15 ? "text-rose-600" : "text-slate-700"}`}>{t.dias} d</span>
                    </div>
                    <div className="truncate text-xs text-slate-500">
                      espera a <Link href={`/tareas/${t.nudoId}`} className="enlace">{t.nudo}</Link>{t.responsable ? ` · ${t.responsable}` : ""}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">No hay pendientes bloqueadas por otra tarea.</p>
            )}
          </Panel>
          <Panel titulo="Pendientes por contraparte" ayuda="Pendientes que involucran a cada contraparte. Al pasar el dedo o el mouse se ven los días promedio abiertas.">
            <BarrasApiladas
              filas={contrapartes.map((c) => ({ clave: String(c.id), nombre: `${c.nombre} (${Math.round(c.diasPromedio)} d)`, valores: { atrasadas: c.atrasadas, alDia: c.pendientes - c.atrasadas } }))}
              series={[
                { clave: "atrasadas", nombre: "Atrasadas", color: COLOR.rojo },
                { clave: "alDia", nombre: "Al día", color: COLOR.azul },
              ]}
            />
          </Panel>
        </div>
      </Seccion>

      <Seccion titulo="Por macrosector">
        <div className="mb-4 grid gap-4 xl:grid-cols-2">
          <Panel titulo="Tareas por macrosector" ayuda="Tareas ingresadas en el período en cada macrosector, según cómo están hoy.">
            <BarrasApiladas
              filas={porBarrio.map((b) => ({
                clave: b.clave,
                nombre: b.nombre,
                valores: { atrasadas: b.abiertasVencidas, alDia: b.abiertas - b.abiertasVencidas, cerradas: b.resueltas + b.fallidas + b.descartadas },
              }))}
              series={[
                { clave: "atrasadas", nombre: "Pendientes atrasadas", color: COLOR.rojo },
                { clave: "alDia", nombre: "Pendientes al día", color: COLOR.azul },
                { clave: "cerradas", nombre: "Cerradas", color: COLOR.gris },
              ]}
              enlace={(clave) => (clave === "—" ? null : `/macrosectores/${clave}`)}
            />
          </Panel>
          <Panel titulo="Mapa por macrosector" extra={<Link href="/mapa" className="enlace text-sm">Ver mapa completo</Link>}>
            {hayGeometria ? (
              <MapaTareas alto="h-72" puntos={[]} barrios={barriosMapa} />
            ) : (
              <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                Aún no se cargan los polígonos de los macrosectores. Un administrador puede subirlos en <Link href="/admin/macrosectores" className="enlace">Macrosectores y mapa</Link>.
              </p>
            )}
          </Panel>
        </div>
        <TablaGrupos titulo="Detalle por macrosector" filas={porBarrio} />
      </Seccion>

      <details className="mb-6">
        <summary className="cursor-pointer text-sm font-semibold uppercase tracking-wide text-slate-500">Más detalle: por tema, responsable y etiqueta</summary>
        <div className="mt-3 space-y-4">
          <TablaGrupos titulo="Por tema (15 con más tareas)" filas={porTema} />
          <TablaGrupos titulo="Por responsable" filas={porResp} />
          {porEtiqueta.length > 0 && <TablaGrupos titulo="Por etiqueta" filas={porEtiqueta} />}
        </div>
      </details>
    </>
  );
}

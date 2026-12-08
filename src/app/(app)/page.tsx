import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Encabezado } from "@/components/Encabezado";
import { ListaTareas } from "@/components/ListaTareas";
import { requerirUsuario } from "@/lib/auth";
import { DIAS_ALERTA } from "@/lib/constantes";
import { hoy } from "@/lib/fechas";
import { contarTareas, listarTareas } from "@/lib/tareas";

export const dynamic = "force-dynamic";

export default async function Panel() {
  const u = await requerirUsuario();
  const [pendientes, vencidas, porVencer, nuevas, mias, macro] = await Promise.all([
    contarTareas({ estado: "pendiente", subtareas: "si" }),
    listarTareas({ plazo: "vencidas", orden: "plazo", subtareas: "si" }),
    listarTareas({ plazo: "por_vencer", orden: "plazo", subtareas: "si" }),
    listarTareas({ plazo: "recientes", orden: "ingreso", subtareas: "si" }),
    listarTareas({ responsable: "yo", orden: "plazo", subtareas: "si" }, u.id, 30),
    porMacrosector(),
  ]);

  const cifras = [
    { n: pendientes, t: "Pendientes en total", corto: "Pendientes", c: "text-slate-900", href: "/tareas?estado=pendiente&subtareas=si" },
    { n: vencidas.length, t: "Vencidas", corto: "Vencidas", c: "text-rose-600", href: "/tareas?plazo=vencidas&subtareas=si" },
    { n: porVencer.length, t: `Vencen en ≤ ${DIAS_ALERTA} días`, corto: "Por vencer", c: "text-amber-600", href: "/tareas?plazo=por_vencer&subtareas=si" },
    { n: nuevas.length, t: "Recién ingresadas", corto: "Nuevas", c: "text-sky-600", href: "/tareas?plazo=recientes&subtareas=si" },
    { n: mias.length, t: "Mis tareas abiertas", corto: "Mías", c: "text-marca-700", href: "/tareas?responsable=yo&subtareas=si" },
  ];

  return (
    <>
      <Encabezado titulo={`Hola, ${u.nombre.split(" ")[0]}`} bajada="Lo más urgente primero.">
        <Link href="/tareas/nueva" className="btn-nueva" data-tour="nueva-tarea">+ Nueva tarea</Link>
      </Encabezado>
      {/* En celular: una sola fila de 5 cifras pequeñas, para dejar más espacio a las tareas. */}
      <div className="mb-4 grid grid-cols-5 gap-1.5 lg:gap-3" data-tour="cifras">
        {cifras.map((c) => (
          <Link
            key={c.t}
            href={c.href}
            title={c.t}
            className="tarjeta px-1 py-2 text-center hover:ring-2 hover:ring-marca-100 lg:p-4 lg:text-left"
          >
            <div className={`text-xl font-bold leading-tight lg:text-3xl ${c.c}`}>{c.n}</div>
            <div className="truncate text-[11px] leading-tight text-slate-600 lg:hidden">{c.corto}</div>
            <div className="hidden text-sm text-slate-600 lg:block">{c.t}</div>
          </Link>
        ))}
      </div>
      <PanelMacrosectores filas={macro} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Seccion titulo="🔴 Plazo vencido" tareas={vencidas.slice(0, 15)} total={vencidas.length} href="/tareas?plazo=vencidas&subtareas=si" />
        <Seccion titulo="🟠 Por vencer" tareas={porVencer} total={porVencer.length} href="/tareas?plazo=por_vencer&subtareas=si" />
        <Seccion titulo="🆕 Recién ingresadas" tareas={nuevas.slice(0, 10)} total={nuevas.length} href="/tareas?plazo=recientes&subtareas=si" />
        <Seccion titulo="👤 Mis tareas" tareas={mias.slice(0, 10)} total={mias.length} href="/tareas?responsable=yo&subtareas=si" />
      </div>
    </>
  );
}

function Seccion({ titulo, tareas, total, href }: { titulo: string; tareas: Awaited<ReturnType<typeof listarTareas>>; total: number; href: string }) {
  return (
    <section className="tarjeta overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="font-semibold">{titulo} <span className="text-slate-400">({total})</span></h2>
        <Link href={href} className="enlace text-sm">Ver todas</Link>
      </div>
      <ListaTareas tareas={tareas} vacio="Nada por aquí 🎉" />
    </section>
  );
}

type FilaMacro = { codigo: string; nombre: string; color: string; pendientes: number; vencidas: number };

/** Tareas pendientes (y vencidas) de cada macrosector, en el orden fijo de la lista. Solo tareas principales. */
async function porMacrosector(): Promise<FilaMacro[]> {
  const filas = (await db.execute(sql`
    SELECT coalesce(b.codigo,'sin') AS codigo, coalesce(b.nombre,'Sin macrosector') AS nombre, coalesce(b.color,'#94a3b8') AS color,
      count(t.id) FILTER (WHERE t.estado = 'pendiente')::int AS pendientes,
      count(t.id) FILTER (WHERE t.estado = 'pendiente' AND t.fecha_termino < ${hoy()})::int AS vencidas
    FROM barrios b FULL OUTER JOIN tareas t ON t.barrio_id = b.id AND t.padre_id IS NULL
    WHERE t.id IS NULL OR t.padre_id IS NULL
    GROUP BY b.codigo, b.nombre, b.color, b.orden
    ORDER BY coalesce(b.orden, 1000), b.nombre`)) as unknown as FilaMacro[];
  // «Sin macrosector» solo aparece si tiene tareas pendientes.
  return filas.filter((f) => f.codigo !== "sin" || Number(f.pendientes) > 0);
}

function PanelMacrosectores({ filas }: { filas: FilaMacro[] }) {
  if (!filas.length) return null;
  return (
    <section className="mb-4" data-tour="macrosectores">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold">Macrosectores <span className="text-sm font-normal text-slate-500">· tareas pendientes</span></h2>
        <Link href="/macrosectores" className="enlace text-sm">Ver detalle</Link>
      </div>
      {/* En celular: fila deslizable; en escritorio: cuadrícula. */}
      <div className="-mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 2xl:grid-cols-10">
        {filas.map((f) => (
          <Link
            key={f.codigo}
            href={`/macrosectores/${f.codigo}?estado=pendiente`}
            className="tarjeta flex min-w-[8.5rem] shrink-0 snap-start flex-col gap-1 border-l-4 px-3 py-2 hover:ring-2 hover:ring-marca-100 lg:min-w-0"
            style={{ borderLeftColor: f.color }}
          >
            <span className="truncate text-xs font-medium text-slate-600" title={f.nombre}>{f.nombre}</span>
            <span className="flex items-baseline gap-2">
              <span className="text-xl font-bold leading-tight">{Number(f.pendientes)}</span>
              {Number(f.vencidas) > 0 && <span className="text-xs font-semibold text-rose-600">{Number(f.vencidas)} vencida{Number(f.vencidas) === 1 ? "" : "s"}</span>}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

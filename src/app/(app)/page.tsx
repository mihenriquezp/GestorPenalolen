import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Encabezado } from "@/components/Encabezado";
import { ResumenTareas } from "@/components/ResumenTareas";
import { requerirUsuario } from "@/lib/auth";
import { hoy } from "@/lib/fechas";

export const dynamic = "force-dynamic";

export default async function Panel() {
  const u = await requerirUsuario();
  const macro = await porMacrosector();
  return (
    <>
      <Encabezado titulo={`Hola, ${u.nombre.split(" ")[0]}`} bajada="Lo más urgente primero.">
        <Link href="/tareas/nueva" className="btn-nueva" data-tour="nueva-tarea">+ Nueva tarea</Link>
      </Encabezado>
      <ResumenTareas usuarioId={u.id} medio={<PanelMacrosectores filas={macro} />} />
    </>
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
            href={`/macrosectores/${f.codigo}`}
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

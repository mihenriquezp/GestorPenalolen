import Link from "next/link";
import { Suspense } from "react";
import { BarraFiltros } from "@/components/BarraFiltros";
import { Encabezado } from "@/components/Encabezado";
import { ListaTareas } from "@/components/ListaTareas";
import { requerirUsuario } from "@/lib/auth";
import { catalogos, listarTareas, ORDENES, type Filtros } from "@/lib/tareas";

export const dynamic = "force-dynamic";

export default async function PaginaTareas({ searchParams }: { searchParams: Promise<Filtros> }) {
  const u = await requerirUsuario();
  const f = await searchParams;
  const [filas, cat] = await Promise.all([listarTareas(f, u.id), catalogos()]);
  return (
    <>
      <Encabezado titulo="Tareas" bajada={`${filas.length}${filas.length === 500 ? "+" : ""} resultado(s)`}>
        <Link href="/tareas/nueva" className="btn-primario">+ Nueva tarea</Link>
      </Encabezado>
      <Suspense>
        <BarraFiltros
          barrios={cat.barrios}
          tipos={cat.tipos}
          usuarios={cat.usuarios}
          etiquetas={cat.etiquetas}
          ordenes={ORDENES}
        />
      </Suspense>
      <div className="tarjeta overflow-hidden" data-tour="lista">
        <ListaTareas tareas={filas} />
      </div>
    </>
  );
}

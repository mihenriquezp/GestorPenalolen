import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { barrios, mesaSeguridad, type EstadoTarea } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { InsigniaBarrio } from "@/components/Insignias";
import { FiltrosMesa } from "@/components/mesa/FiltrosMesa";
import { SelectorEstadoMesa } from "@/components/mesa/SelectorEstadoMesa";
import { TextoConEnlaces } from "@/components/mesa/TextoConEnlaces";
import { requerirUsuario } from "@/lib/auth";
import { ESTADOS, ESTADOS_ABIERTOS, ESTADOS_CERRADOS } from "@/lib/constantes";
import { formatoFecha } from "@/lib/fechas";

export const dynamic = "force-dynamic";

type Filtros = { q?: string; estado?: string; sector?: string; orden?: string };

export default async function PaginaMesaSeguridad({ searchParams }: { searchParams: Promise<Filtros> }) {
  await requerirUsuario();
  const f = await searchParams;

  const condiciones: SQL[] = [];
  if (f.estado === "cerradas") condiciones.push(inArray(mesaSeguridad.estado, ESTADOS_CERRADOS));
  else if (ESTADOS.some((e) => e.valor === f.estado)) condiciones.push(eq(mesaSeguridad.estado, f.estado as EstadoTarea));
  else if (f.estado !== "todas") condiciones.push(inArray(mesaSeguridad.estado, ESTADOS_ABIERTOS));
  if (f.sector === "sin") condiciones.push(isNull(mesaSeguridad.barrioId));
  else if (f.sector) condiciones.push(eq(barrios.codigo, f.sector));
  if (f.q?.trim()) {
    const q = `%${f.q.trim()}%`;
    condiciones.push(
      or(
        ilike(mesaSeguridad.tema, q),
        ilike(mesaSeguridad.accion, q),
        ilike(mesaSeguridad.direccion, q),
        ilike(mesaSeguridad.descripcion, q),
        ilike(mesaSeguridad.seguimiento, q),
        ilike(mesaSeguridad.sector, q),
      )!,
    );
  }
  const orden =
    f.orden === "antiguos"
      ? [sql`${mesaSeguridad.fecha} ASC NULLS LAST`, asc(mesaSeguridad.id)]
      : f.orden === "tema"
        ? [asc(mesaSeguridad.tema)]
        : [sql`${mesaSeguridad.fecha} DESC NULLS LAST`, desc(mesaSeguridad.id)];

  const [filas, listaBarrios] = await Promise.all([
    db
      .select({
        id: mesaSeguridad.id,
        fecha: mesaSeguridad.fecha,
        tema: mesaSeguridad.tema,
        accion: mesaSeguridad.accion,
        sector: mesaSeguridad.sector,
        direccion: mesaSeguridad.direccion,
        descripcion: mesaSeguridad.descripcion,
        seguimiento: mesaSeguridad.seguimiento,
        estado: mesaSeguridad.estado,
        fechaCierre: mesaSeguridad.fechaCierre,
        barrioCodigo: barrios.codigo,
        barrioNombre: barrios.nombre,
        barrioColor: barrios.color,
      })
      .from(mesaSeguridad)
      .leftJoin(barrios, eq(barrios.id, mesaSeguridad.barrioId))
      .where(condiciones.length ? and(...condiciones) : undefined)
      .orderBy(...orden),
    db.select({ codigo: barrios.codigo, nombre: barrios.nombre }).from(barrios).orderBy(asc(barrios.nombre)),
  ]);

  return (
    <>
      <Encabezado titulo="Mesa de seguridad" bajada={`${filas.length} tema(s). Seguimiento aparte de las tareas, cargado desde la hoja «Mesa de seguridad» del Excel o agregado aquí.`}>
        <Link href="/mesa-seguridad/nuevo" className="btn-primario">+ Nuevo tema</Link>
      </Encabezado>
      <Suspense>
        <FiltrosMesa barrios={listaBarrios} />
      </Suspense>
      <div className="tarjeta overflow-hidden">
        {filas.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-slate-500">No hay temas para mostrar.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filas.map((t) => (
              <li key={t.id} className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-xs font-semibold text-slate-500">{formatoFecha(t.fecha)}</span>
                    <Link href={`/mesa-seguridad/${t.id}`} className="font-medium text-slate-900 hover:text-marca-500">
                      {t.tema}
                    </Link>
                    <InsigniaBarrio codigo={t.barrioCodigo} nombre={t.barrioNombre} color={t.barrioColor} />
                    {!t.barrioCodigo && t.sector && <span className="rounded bg-slate-100 px-1.5 text-xs text-slate-600">{t.sector}</span>}
                    {t.direccion && <span className="text-xs text-slate-500">📍 {t.direccion}</span>}
                  </div>
                  {t.accion && (
                    <p className="text-sm text-slate-700">
                      <TextoConEnlaces texto={t.accion} />
                    </p>
                  )}
                  {t.descripcion && (
                    <p className="text-sm text-slate-500">
                      <TextoConEnlaces texto={t.descripcion} />
                    </p>
                  )}
                  {t.seguimiento && (
                    <p className="rounded-md bg-amber-50 px-2 py-1 text-sm text-amber-900">
                      <span className="font-semibold">Seguimiento: </span>
                      <TextoConEnlaces texto={t.seguimiento} />
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <SelectorEstadoMesa id={t.id} estado={t.estado} />
                  {t.fechaCierre && <span className="text-xs text-slate-400">Cerrado {formatoFecha(t.fechaCierre)}</span>}
                  <Link href={`/mesa-seguridad/${t.id}`} className="text-xs font-medium text-marca-500 hover:underline">Editar</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

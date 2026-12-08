import { and, asc, desc, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/db";
import { barrios, mesaSeguridad, type EstadoTarea } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { FiltrosMesa } from "@/components/mesa/FiltrosMesa";
import { TarjetaMesa, type FilaMesa } from "@/components/mesa/TarjetaMesa";
import { requerirUsuario } from "@/lib/auth";
import { ESTADOS, ESTADOS_CERRADOS } from "@/lib/constantes";
import { formatoFecha } from "@/lib/fechas";

export const dynamic = "force-dynamic";

type Filtros = { q?: string; estado?: string; sector?: string; orden?: string };

export default async function PaginaMesaSeguridad({ searchParams }: { searchParams: Promise<Filtros> }) {
  await requerirUsuario();
  const f = await searchParams;

  // El estado se filtra después, para poder mostrar cuántos hay en cada pestaña.
  const condiciones: SQL[] = [];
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
  const porFecha = f.orden !== "tema";
  const orden =
    f.orden === "antiguos"
      ? [sql`${mesaSeguridad.fecha} ASC NULLS LAST`, asc(mesaSeguridad.id)]
      : f.orden === "tema"
        ? [asc(mesaSeguridad.tema)]
        : [sql`${mesaSeguridad.fecha} DESC NULLS LAST`, desc(mesaSeguridad.id)];

  const [todas, listaBarrios] = await Promise.all([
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
    db.select({ codigo: barrios.codigo, nombre: barrios.nombre }).from(barrios).orderBy(asc(barrios.orden), asc(barrios.nombre)),
  ]);

  const cerrado = (e: string) => (ESTADOS_CERRADOS as string[]).includes(e);
  const conteo = { abiertas: todas.filter((t) => !cerrado(t.estado)).length, cerradas: todas.filter((t) => cerrado(t.estado)).length, todas: todas.length };
  const filas: FilaMesa[] = todas.filter((t) =>
    f.estado === "todas" ? true : f.estado === "cerradas" ? cerrado(t.estado) : ESTADOS.some((e) => e.valor === f.estado) ? t.estado === f.estado : !cerrado(t.estado),
  );

  // Agrupadas por fecha de la mesa (cada fecha = una reunión), salvo que se ordene por tema.
  const grupos: { titulo: string | null; filas: FilaMesa[] }[] = [];
  for (const t of filas) {
    const titulo = porFecha ? (t.fecha ? `Mesa del ${formatoFecha(t.fecha)}` : "Sin fecha") : null;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.titulo === titulo) ultimo.filas.push(t);
    else grupos.push({ titulo, filas: [t] });
  }

  return (
    <>
      <Encabezado titulo="Mesa de seguridad" bajada="Temas revisados en la mesa de seguridad. Es un seguimiento aparte de las tareas.">
        <Link href="/mesa-seguridad/nuevo" className="btn-primario">+ Nuevo tema</Link>
      </Encabezado>
      <Suspense>
        <FiltrosMesa barrios={listaBarrios} conteo={conteo} />
      </Suspense>
      {filas.length === 0 ? (
        <p className="tarjeta px-4 py-8 text-center text-sm text-slate-500">No hay temas para mostrar con estos filtros.</p>
      ) : (
        <div className="space-y-6">
          {grupos.map((g, i) => (
            <section key={i}>
              {g.titulo && (
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-marca-900">
                  {g.titulo}
                  <span className="rounded-full bg-slate-200 px-2 text-xs font-semibold text-slate-600">{g.filas.length}</span>
                </h2>
              )}
              <div className="grid gap-3 xl:grid-cols-2">
                {g.filas.map((t) => <TarjetaMesa key={t.id} t={t} mostrarFecha={!porFecha} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

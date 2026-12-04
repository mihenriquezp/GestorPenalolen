import { asc, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { contrapartes } from "@/db/schema";
import { eliminarContraparte, guardarContraparte } from "@/app/acciones/contrapartes";
import { Encabezado } from "@/components/Encabezado";
import { requerirUsuario } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Contrapartes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requerirUsuario();
  const { q } = await searchParams;
  const filas = await db
    .select({
      c: contrapartes,
      tareas: sql<number>`(SELECT count(*)::int FROM tarea_contrapartes tc WHERE tc.contraparte_id = ${contrapartes.id})`,
      abiertas: sql<number>`(SELECT count(*)::int FROM tarea_contrapartes tc JOIN tareas t ON t.id = tc.tarea_id WHERE tc.contraparte_id = ${contrapartes.id} AND t.estado NOT IN ('resuelto','fallido','descartado'))`,
    })
    .from(contrapartes)
    .where(q ? or(ilike(contrapartes.area, `%${q}%`), ilike(contrapartes.nombre, `%${q}%`), ilike(contrapartes.contacto, `%${q}%`)) : undefined)
    .orderBy(asc(contrapartes.area), asc(contrapartes.nombre));

  return (
    <>
      <Encabezado titulo="Directorio de contrapartes" bajada="Vecinos, divisiones municipales e instituciones con las que se coordinan las tareas." />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="tarjeta overflow-hidden lg:col-span-2">
          <form className="border-b border-slate-100 p-3">
            <input name="q" defaultValue={q} className="campo" placeholder="Buscar por área, nombre o contacto…" />
          </form>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Área / contraparte</th>
                <th className="px-4 py-2">Nombre</th>
                <th className="hidden px-4 py-2 md:table-cell">Contacto</th>
                <th className="px-4 py-2 text-right">Tareas</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filas.map(({ c, tareas, abiertas }) => (
                <tr key={c.id}>
                  <td className="px-4 py-2 font-medium">{c.area}</td>
                  <td className="px-4 py-2">{c.nombre ?? "—"}</td>
                  <td className="hidden px-4 py-2 text-slate-600 md:table-cell">{c.contacto ?? "—"}</td>
                  <td className="px-4 py-2 text-right">{abiertas} abiertas / {tareas}</td>
                  <td className="px-2 py-2 text-right">
                    {tareas === 0 && (
                      <form action={eliminarContraparte}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="text-xs text-slate-400 hover:text-rose-600">Borrar</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {filas.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Sin contrapartes.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <form action={guardarContraparte} className="tarjeta h-fit space-y-3 p-4">
          <h2 className="font-semibold">Nueva contraparte</h2>
          <div><label className="etiqueta-campo">Área o contraparte *</label><input name="area" required className="campo" placeholder="DOM, Vecino/a, Aguas Andinas…" /></div>
          <div><label className="etiqueta-campo">Nombre</label><input name="nombre" className="campo" /></div>
          <div><label className="etiqueta-campo">Contacto</label><input name="contacto" className="campo" placeholder="Teléfono o correo" /></div>
          <div><label className="etiqueta-campo">Notas</label><textarea name="notas" rows={2} className="campo" /></div>
          <button className="btn-primario w-full">Guardar</button>
        </form>
      </div>
    </>
  );
}

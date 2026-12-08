import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { barrios } from "@/db/schema";
import { eliminarBarrio, guardarBarrio } from "@/app/acciones/admin";
import { Encabezado } from "@/components/Encabezado";
import { MapaTareas } from "@/components/mapa";
import { requerirAdmin } from "@/lib/auth";
import { FormGeojson } from "./FormGeojson";

export const dynamic = "force-dynamic";

export default async function AdminBarrios() {
  await requerirAdmin();
  const lista = await db
    .select({ b: barrios, tareas: sql<number>`(SELECT count(*)::int FROM tareas t WHERE t.barrio_id = ${barrios.id})` })
    .from(barrios)
    .orderBy(asc(barrios.orden), asc(barrios.nombre));
  return (
    <>
      <Encabezado titulo="Macrosectores y mapa" bajada="Edita los macrosectores (código, nombre, alias usados en el Excel) y carga sus polígonos georreferenciados." />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="space-y-4">
          <div className="tarjeta overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr><th className="px-3 py-2">Código</th><th className="px-3 py-2">Nombre</th><th className="px-3 py-2">Alias (coma)</th><th className="px-3 py-2">Color</th><th className="px-3 py-2">Mapa</th><th /></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lista.map(({ b, tareas }) => (
                  <tr key={b.id}>
                    <td colSpan={6} className="p-0">
                      <form action={guardarBarrio} className="flex items-center gap-2 px-3 py-2">
                        <input type="hidden" name="id" value={b.id} />
                        <input name="codigo" defaultValue={b.codigo} className="campo w-16 py-1" />
                        <input name="nombre" defaultValue={b.nombre} className="campo py-1" />
                        <input name="alias" defaultValue={b.alias.join(", ")} className="campo py-1" />
                        <input name="color" type="color" defaultValue={b.color} className="h-8 w-10 shrink-0 rounded border border-slate-300" />
                        <span className="w-12 shrink-0 text-center text-xs" title="¿Tiene polígono?">{b.geometria ? "✓" : "—"}</span>
                        <button className="btn-secundario shrink-0 py-1 text-xs">Guardar</button>
                      </form>
                      <form action={eliminarBarrio} className="-mt-1 px-3 pb-2 text-right">
                        <input type="hidden" name="id" value={b.id} />
                        <span className="mr-2 text-xs text-slate-400">{tareas} tarea(s)</span>
                        <button className="text-xs text-slate-400 hover:text-rose-600">Eliminar macrosector</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form action={guardarBarrio} className="tarjeta flex flex-wrap items-end gap-2 p-4">
            <h2 className="w-full font-semibold">Agregar macrosector</h2>
            <label className="w-20"><span className="etiqueta-campo">Código</span><input name="codigo" required className="campo" /></label>
            <label className="flex-1"><span className="etiqueta-campo">Nombre</span><input name="nombre" required className="campo" /></label>
            <label className="flex-1"><span className="etiqueta-campo">Alias</span><input name="alias" className="campo" /></label>
            <input name="color" type="color" defaultValue="#0891b2" className="h-9 w-10 rounded border border-slate-300" />
            <button className="btn-primario">Agregar</button>
          </form>
          <FormGeojson />
        </div>
        <MapaTareas alto="h-[36rem]" puntos={[]} barrios={lista.map(({ b }) => ({ codigo: b.codigo, nombre: b.nombre, color: b.color, geometria: b.geometria }))} />
      </div>
    </>
  );
}

import { asc, sql } from "drizzle-orm";
import { db } from "@/db";
import { tareas, usuarios } from "@/db/schema";
import { responsablePorDefecto } from "@/lib/ajustes";
import { actualizarUsuario } from "@/app/acciones/admin";
import { Encabezado } from "@/components/Encabezado";
import { requerirAdmin } from "@/lib/auth";
import { textoDominios } from "@/lib/correo-dominio";
import { posiblesDuplicados } from "@/lib/unir-personas";
import { FormEnlace, FormNuevoUsuario, FormReasignar, FormResponsableDefecto, FormUnirPersonas } from "./Formularios";

export const dynamic = "force-dynamic";

const ESTADO_U = {
  sin_cuenta: { t: "Disponible (sin cuenta)", c: "bg-slate-100 text-slate-600" },
  pendiente: { t: "Confirmando correo", c: "bg-amber-100 text-amber-800" },
  activo: { t: "Activo", c: "bg-emerald-100 text-emerald-800" },
  inactivo: { t: "Desactivado", c: "bg-rose-100 text-rose-700" },
};

export default async function Usuarios() {
  const yo = await requerirAdmin();
  const [lista, conteos, porDefecto] = await Promise.all([
    db.select().from(usuarios).orderBy(asc(usuarios.nombre)),
    db.select({ id: tareas.responsableId, n: sql<number>`count(*)::int` }).from(tareas).groupBy(tareas.responsableId),
    responsablePorDefecto(),
  ]);
  const nTareas = new Map(conteos.map((c) => [c.id, c.n]));
  const personas = lista.filter((u) => u.estado !== "inactivo").map((u) => ({ id: u.id, nombre: u.nombre, tareas: nTareas.get(u.id) ?? 0 }));
  const paraUnir = lista.map((u) => ({ id: u.id, nombre: u.nombre, tareas: nTareas.get(u.id) ?? 0, conCuenta: u.estado === "activo" || !!u.passwordHash, alias: u.alias }));
  const sugerencias = posiblesDuplicados(lista).map((g) => g.map((p) => p.id));
  // Sugerencia para el traspaso: si yo (administrador) tengo tareas, pasarlas al responsable por defecto.
  const desdeSugerido = (nTareas.get(yo.id) ?? 0) > 0 && yo.id !== porDefecto ? yo.id : null;
  return (
    <>
      <Encabezado
        titulo="Usuarios"
        bajada={`Crea a las personas del equipo. Luego cada una entra a «Crear mi cuenta», elige su nombre, confirma su correo ${textoDominios()} y define su contraseña.`}
      />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="tarjeta overflow-x-auto lg:col-span-2">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="px-4 py-2">Persona</th><th className="px-4 py-2">Correo</th><th className="px-4 py-2">Perfil</th><th className="px-4 py-2">Estado</th><th className="px-4 py-2" /></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lista.map((u) => (
                <tr key={u.id} className="align-top">
                  <td className="px-4 py-3">
                    <div className="font-medium">{u.nombre}</div>
                    {u.cargo && <div className="text-xs text-slate-500">{u.cargo}</div>}
                    {u.alias.length > 0 && <div className="text-xs text-slate-500">También: {u.alias.join(", ")}</div>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{u.email ?? "—"}</td>
                  <td className="px-4 py-3 capitalize">
                    {u.rol}
                    <div className="text-xs normal-case text-slate-500">{nTareas.get(u.id) ?? 0} tarea(s){u.id === porDefecto ? " · por defecto" : ""}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO_U[u.estado].c}`}>{ESTADO_U[u.estado].t}</span>
                  </td>
                  <td className="px-4 py-3">
                    <details className="text-xs">
                      <summary className="enlace cursor-pointer">Opciones</summary>
                      <div className="mt-2 w-56 space-y-2">
                        <form action={actualizarUsuario} className="space-y-1">
                          <input type="hidden" name="id" value={u.id} />
                          <input name="nombre" defaultValue={u.nombre} className="campo py-1 text-xs" />
                          <input name="cargo" defaultValue={u.cargo ?? ""} placeholder="Cargo" className="campo py-1 text-xs" />
                          <input name="alias" defaultValue={u.alias.join(", ")} placeholder="Otros nombres (Santi, Santiago)" title="Nombres con que aparece en el Excel, separados por coma" className="campo py-1 text-xs" />
                          <input type="hidden" name="accion" value="renombrar" />
                          <button className="btn-secundario w-full py-1 text-xs">Guardar</button>
                        </form>
                        <div className="flex flex-wrap gap-1">
                          {u.rol === "gestor" ? (
                            <BotonAccion id={u.id} accion="rol_admin">Hacer administrador</BotonAccion>
                          ) : (
                            u.id !== yo.id && <BotonAccion id={u.id} accion="rol_gestor">Hacer gestor</BotonAccion>
                          )}
                          {u.estado === "pendiente" && <BotonAccion id={u.id} accion="liberar">Liberar usuario</BotonAccion>}
                          {u.estado !== "inactivo" && u.id !== yo.id && <BotonAccion id={u.id} accion="desactivar" peligro>Desactivar</BotonAccion>}
                          {u.estado === "inactivo" && <BotonAccion id={u.id} accion="reactivar">Reactivar</BotonAccion>}
                          {u.estado !== "activo" && u.id !== yo.id && <BotonAccion id={u.id} accion="eliminar" peligro title="Solo si no tiene tareas asignadas">Eliminar</BotonAccion>}
                        </div>
                        {u.email && u.estado !== "inactivo" && <FormEnlace id={u.id} activo={u.estado === "activo"} />}
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-4">
          <FormNuevoUsuario />
          <FormResponsableDefecto personas={personas} actual={porDefecto} />
          <FormReasignar personas={personas} desde={desdeSugerido} hacia={porDefecto} />
          <FormUnirPersonas personas={paraUnir} sugerencias={sugerencias} />
        </div>
      </div>
    </>
  );
}

/** Un formulario por botón: así la acción elegida siempre llega al servidor. */
function BotonAccion({ id, accion, peligro, title, children }: { id: number; accion: string; peligro?: boolean; title?: string; children: React.ReactNode }) {
  return (
    <form action={actualizarUsuario}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="accion" value={accion} />
      <button title={title} className={`${peligro ? "btn-peligro" : "btn-secundario"} py-1 text-xs`}>{children}</button>
    </form>
  );
}

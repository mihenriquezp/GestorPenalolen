import Link from "next/link";
import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  adjuntos,
  barrios,
  contrapartes,
  correos,
  dependencias,
  etiquetas,
  historial,
  notas,
  tareaContrapartes,
  tareaEtiquetas,
  tareas,
  tiposTarea,
  usuarios,
} from "@/db/schema";
import {
  agregarDependencia,
  agregarNota,
  cambiarEstado,
  desvincularContraparte,
  eliminarAdjunto,
  eliminarCorreo,
  eliminarNota,
  eliminarTarea,
  quitarDependencia,
  vincularContraparte,
} from "@/app/acciones/tareas";
import { ChipPlazo, InsigniaBarrio, InsigniaEstado, InsigniaImportancia, PuntoTipo } from "@/components/Insignias";
import { ListaTareas } from "@/components/ListaTareas";
import { MapaTareas } from "@/components/mapa";
import { requerirUsuario } from "@/lib/auth";
import { ESTADOS, ESTADOS_ABIERTOS } from "@/lib/constantes";
import { diferenciaDias, formatoFecha, formatoFechaHora } from "@/lib/fechas";
import { columnasListado } from "@/lib/tareas";
import { FormAdjuntos, FormCorreo } from "./FormsCliente";

export const dynamic = "force-dynamic";

function Bloque({ titulo, children, extra }: { titulo: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <section className="tarjeta p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  );
}

function Dato({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{k}</dt>
      <dd className="mt-0.5 text-sm text-slate-800">{v || "—"}</dd>
    </div>
  );
}

export default async function DetalleTarea({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario();
  const id = Number((await params).id);
  if (!id) notFound();
  const [fila] = await db
    .select({
      t: tareas,
      barrio: barrios,
      tipoNombre: tiposTarea.nombre,
      tipoColor: tiposTarea.color,
      responsable: usuarios.nombre,
    })
    .from(tareas)
    .leftJoin(barrios, eq(barrios.id, tareas.barrioId))
    .leftJoin(tiposTarea, eq(tiposTarea.id, tareas.tipoId))
    .leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
    .where(eq(tareas.id, id));
  if (!fila) notFound();
  const t = fila.t;

  const [padre, subtareas, cps, todasCps, ets, cors, adjs, nts, hist, nudos, bloqueadas, candidatas] = await Promise.all([
    t.padreId ? db.select({ id: tareas.id, titulo: tareas.titulo }).from(tareas).where(eq(tareas.id, t.padreId)).then((r) => r[0]) : null,
    db
      .select(columnasListado)
      .from(tareas)
      .leftJoin(barrios, eq(barrios.id, tareas.barrioId))
      .leftJoin(tiposTarea, eq(tiposTarea.id, tareas.tipoId))
      .leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
      .where(eq(tareas.padreId, id))
      .orderBy(asc(tareas.fechaTermino)),
    db
      .select({ c: contrapartes, rol: tareaContrapartes.rol })
      .from(tareaContrapartes)
      .innerJoin(contrapartes, eq(contrapartes.id, tareaContrapartes.contraparteId))
      .where(eq(tareaContrapartes.tareaId, id)),
    db.select().from(contrapartes).orderBy(asc(contrapartes.area), asc(contrapartes.nombre)),
    db.select({ n: etiquetas.nombre }).from(tareaEtiquetas).innerJoin(etiquetas, eq(etiquetas.id, tareaEtiquetas.etiquetaId)).where(eq(tareaEtiquetas.tareaId, id)),
    db.select().from(correos).where(eq(correos.tareaId, id)).orderBy(desc(correos.creadoEn)),
    db
      .select({ id: adjuntos.id, nombre: adjuntos.nombre, tamano: adjuntos.tamano, creadoEn: adjuntos.creadoEn })
      .from(adjuntos)
      .where(and(eq(adjuntos.tareaId, id), sql`NOT EXISTS (SELECT 1 FROM correos c WHERE c.adjunto_id = ${adjuntos.id})`))
      .orderBy(desc(adjuntos.creadoEn)),
    db
      .select({ id: notas.id, texto: notas.texto, creadoEn: notas.creadoEn, autor: usuarios.nombre, autorId: notas.autorId })
      .from(notas)
      .leftJoin(usuarios, eq(usuarios.id, notas.autorId))
      .where(eq(notas.tareaId, id))
      .orderBy(desc(notas.creadoEn)),
    db
      .select({ h: historial, usuario: usuarios.nombre })
      .from(historial)
      .leftJoin(usuarios, eq(usuarios.id, historial.usuarioId))
      .where(eq(historial.tareaId, id))
      .orderBy(desc(historial.creadoEn))
      .limit(100),
    db
      .select({ id: tareas.id, titulo: tareas.titulo, estado: tareas.estado })
      .from(dependencias)
      .innerJoin(tareas, eq(tareas.id, dependencias.nudoId))
      .where(eq(dependencias.bloqueadaId, id)),
    db
      .select({ id: tareas.id, titulo: tareas.titulo, estado: tareas.estado })
      .from(dependencias)
      .innerJoin(tareas, eq(tareas.id, dependencias.bloqueadaId))
      .where(eq(dependencias.nudoId, id)),
    db
      .select({ id: tareas.id, titulo: tareas.titulo, padreId: tareas.padreId })
      .from(tareas)
      .where(and(ne(tareas.id, id), inArray(tareas.estado, ESTADOS_ABIERTOS)))
      .orderBy(asc(tareas.titulo))
      .limit(1000),
  ]);

  const latencia = t.fechaProblema ? diferenciaDias(t.fechaProblema, t.fechaIngreso) : null;
  const duracion = t.fechaCierre ? diferenciaDias(t.fechaIngreso, t.fechaCierre) : null;
  const nudoAbierto = nudos.some((n) => (ESTADOS_ABIERTOS as string[]).includes(n.estado));
  const puedeBorrar = u.rol === "administrador" || t.creadoPorId === u.id;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <div className="mb-2 text-sm text-slate-500">
          <Link href="/tareas" className="enlace">Tareas</Link>
          {padre && (
            <> / <Link href={`/tareas/${padre.id}`} className="enlace">{padre.titulo}</Link></>
          )}
          {" "}/ #{t.id}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">{t.titulo}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <InsigniaEstado estado={t.estado} />
              <InsigniaImportancia importancia={t.importancia} />
              <ChipPlazo t={t} />
              <PuntoTipo nombre={fila.tipoNombre} color={fila.tipoColor} />
              {fila.barrio && <InsigniaBarrio codigo={fila.barrio.codigo} nombre={fila.barrio.nombre} color={fila.barrio.color} />}
              {t.esNudo && <span className="rounded bg-violet-100 px-1.5 text-xs font-bold text-violet-800">TAREA NUDO</span>}
              {nudoAbierto && <span className="rounded bg-orange-100 px-1.5 text-xs font-bold text-orange-800">BLOQUEADA</span>}
              {ets.map((e) => <span key={e.n} className="rounded bg-slate-100 px-1.5 text-xs text-slate-600">#{e.n}</span>)}
            </div>
          </div>
          <div className="flex gap-2">
            <Link href={`/tareas/${t.id}/editar`} className="btn-secundario">Editar</Link>
            {!t.padreId && <Link href={`/tareas/nueva?padre=${t.id}`} className="btn-primario">+ Subtarea</Link>}
          </div>
        </div>
      </div>

      <form action={cambiarEstado} className="tarjeta flex flex-wrap items-center gap-2 p-3">
        <input type="hidden" name="id" value={t.id} />
        <span className="px-1 text-sm font-medium text-slate-600">Cambiar estado:</span>
        {ESTADOS.map((e) => (
          <button
            key={e.valor}
            name="estado"
            value={e.valor}
            disabled={e.valor === t.estado}
            className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition disabled:cursor-default disabled:ring-2 ${e.color} ${e.valor === t.estado ? "ring-offset-1" : "opacity-60 hover:opacity-100"}`}
          >
            {e.etiqueta}
          </button>
        ))}
      </form>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Bloque titulo="Ficha">
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">
              <Dato k="Tema" v={t.tema} />
              <Dato k="Responsable" v={fila.responsable} />
              <Dato k="Dirección" v={t.direccion} />
              <Dato k="Ingreso del requerimiento" v={formatoFecha(t.fechaIngreso)} />
              <Dato k="Inicio real del problema" v={t.fechaProblema ? `${formatoFecha(t.fechaProblema)}${latencia ? ` (${latencia} días antes)` : ""}` : null} />
              <Dato k="Fecha de término" v={formatoFecha(t.fechaTermino)} />
              <Dato k="Fecha de cierre" v={t.fechaCierre ? `${formatoFecha(t.fechaCierre)} (${duracion} días de gestión)` : null} />
              <Dato k="Origen" v={t.origen} />
            </dl>
            {t.descripcion && (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Descripción</dt>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{t.descripcion}</p>
              </div>
            )}
            {t.resultado && (
              <div className="mt-4 rounded-lg bg-emerald-50 p-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Resultado</dt>
                <p className="mt-1 whitespace-pre-wrap text-sm text-emerald-950">{t.resultado}</p>
              </div>
            )}
          </Bloque>

          {!t.padreId && (
            <Bloque titulo={`Subtareas (${subtareas.length})`} extra={<Link href={`/tareas/nueva?padre=${t.id}`} className="enlace text-sm">+ Agregar</Link>}>
              <div className="-mx-5 -mb-5 border-t border-slate-100">
                <ListaTareas tareas={subtareas} vacio="Sin subtareas." />
              </div>
            </Bloque>
          )}

          <Bloque titulo="Notas y seguimiento">
            <form action={agregarNota} className="mb-4 flex gap-2">
              <input type="hidden" name="tareaId" value={t.id} />
              <textarea name="texto" rows={2} required className="campo" placeholder="Escribe un avance, acuerdo o comentario…" />
              <button className="btn-primario self-end">Agregar</button>
            </form>
            <ul className="space-y-3">
              {nts.map((n) => (
                <li key={n.id} className="rounded-lg bg-slate-50 p-3">
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span><strong className="text-slate-700">{n.autor ?? "—"}</strong> · {formatoFechaHora(n.creadoEn)}</span>
                    {(n.autorId === u.id || u.rol === "administrador") && (
                      <form action={eliminarNota}><input type="hidden" name="id" value={n.id} /><button className="hover:text-rose-600">Borrar</button></form>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{n.texto}</p>
                </li>
              ))}
              {nts.length === 0 && <li className="text-sm text-slate-500">Aún no hay notas.</li>}
            </ul>
          </Bloque>

          <Bloque titulo={`Correos (${cors.length})`}>
            <ul className="mb-4 divide-y divide-slate-100">
              {cors.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium">✉ {c.asunto}</div>
                    <div className="text-xs text-slate-500">
                      {[c.remitente, c.fecha && formatoFechaHora(c.fecha)].filter(Boolean).join(" · ")}
                    </div>
                    <div className="mt-1 flex gap-3 text-xs">
                      {c.enlace && <a href={c.enlace} target="_blank" rel="noreferrer" className="enlace">Abrir correo ↗</a>}
                      {c.adjuntoId && <a href={`/api/archivos/${c.adjuntoId}`} className="enlace">Descargar .eml</a>}
                    </div>
                  </div>
                  <form action={eliminarCorreo}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-slate-400 hover:text-rose-600">Quitar</button></form>
                </li>
              ))}
            </ul>
            <FormCorreo tareaId={t.id} />
          </Bloque>

          <Bloque titulo={`Archivos adjuntos (${adjs.length})`}>
            <ul className="mb-4 divide-y divide-slate-100">
              {adjs.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <a href={`/api/archivos/${a.id}`} className="enlace truncate">📎 {a.nombre}</a>
                  <div className="flex shrink-0 items-center gap-3 text-xs text-slate-400">
                    <span>{a.tamano ? `${Math.ceil(a.tamano / 1024)} KB` : ""}</span>
                    <form action={eliminarAdjunto}><input type="hidden" name="id" value={a.id} /><button className="hover:text-rose-600">Quitar</button></form>
                  </div>
                </li>
              ))}
            </ul>
            <FormAdjuntos tareaId={t.id} />
          </Bloque>
        </div>

        <div className="space-y-6">
          {t.lat != null && t.lng != null && (
            <MapaTareas
              alto="h-56"
              puntos={[{ id: t.id, titulo: t.titulo, lat: t.lat, lng: t.lng, color: fila.barrio?.color ?? "#1f6fb8", detalle: t.direccion ?? "" }]}
              barrios={fila.barrio?.geometria ? [{ codigo: fila.barrio.codigo, nombre: fila.barrio.nombre, color: fila.barrio.color, geometria: fila.barrio.geometria }] : []}
            />
          )}

          <Bloque titulo="Contrapartes">
            <ul className="mb-3 space-y-2">
              {cps.map(({ c, rol }) => (
                <li key={c.id} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 p-2 text-sm">
                  <div>
                    <div className="font-medium">{c.area}{c.nombre ? ` – ${c.nombre}` : ""}</div>
                    {(c.contacto || rol) && <div className="text-xs text-slate-500">{[rol, c.contacto].filter(Boolean).join(" · ")}</div>}
                  </div>
                  <form action={desvincularContraparte}>
                    <input type="hidden" name="tareaId" value={t.id} />
                    <input type="hidden" name="contraparteId" value={c.id} />
                    <button className="text-xs text-slate-400 hover:text-rose-600">Quitar</button>
                  </form>
                </li>
              ))}
              {cps.length === 0 && <li className="text-sm text-slate-500">Sin contrapartes.</li>}
            </ul>
            <details className="text-sm">
              <summary className="enlace cursor-pointer">+ Agregar contraparte</summary>
              <form action={vincularContraparte} className="mt-2 space-y-2">
                <input type="hidden" name="tareaId" value={t.id} />
                <select name="contraparteId" className="campo" defaultValue="">
                  <option value="">Elegir del directorio…</option>
                  {todasCps.map((c) => <option key={c.id} value={c.id}>{c.area}{c.nombre ? ` – ${c.nombre}` : ""}</option>)}
                </select>
                <p className="text-xs text-slate-500">…o crear una nueva:</p>
                <input name="area" className="campo" placeholder="Área o contraparte (p. ej. DOM, Vecino/a, JJVV Las Tejas)" />
                <input name="nombre" className="campo" placeholder="Nombre (opcional)" />
                <input name="contacto" className="campo" placeholder="Contacto: teléfono o correo (opcional)" />
                <input name="rol" className="campo" placeholder="Rol en esta tarea (opcional)" />
                <button className="btn-secundario w-full">Agregar</button>
              </form>
            </details>
          </Bloque>

          <Bloque titulo="Interconexiones (nudos)">
            <div className="space-y-3 text-sm">
              <div>
                <div className="mb-1 text-xs font-semibold uppercase text-slate-400">Bloqueada por</div>
                {nudos.length === 0 && <p className="text-slate-500">Nada la bloquea.</p>}
                {nudos.map((n) => (
                  <div key={n.id} className="flex items-center justify-between gap-2 py-1">
                    <Link href={`/tareas/${n.id}`} className="enlace truncate">#{n.id} {n.titulo}</Link>
                    <div className="flex shrink-0 items-center gap-1">
                      <InsigniaEstado estado={n.estado} />
                      <form action={quitarDependencia}>
                        <input type="hidden" name="nudoId" value={n.id} />
                        <input type="hidden" name="bloqueadaId" value={t.id} />
                        <button className="text-xs text-slate-400 hover:text-rose-600">✕</button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-1 text-xs font-semibold uppercase text-slate-400">Bloquea a</div>
                {bloqueadas.length === 0 && <p className="text-slate-500">No bloquea a otras tareas.</p>}
                {bloqueadas.map((n) => (
                  <div key={n.id} className="flex items-center justify-between gap-2 py-1">
                    <Link href={`/tareas/${n.id}`} className="enlace truncate">#{n.id} {n.titulo}</Link>
                    <div className="flex shrink-0 items-center gap-1">
                      <InsigniaEstado estado={n.estado} />
                      <form action={quitarDependencia}>
                        <input type="hidden" name="nudoId" value={t.id} />
                        <input type="hidden" name="bloqueadaId" value={n.id} />
                        <button className="text-xs text-slate-400 hover:text-rose-600">✕</button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
              <details>
                <summary className="enlace cursor-pointer">+ Conectar con otra tarea</summary>
                <form action={agregarDependencia} className="mt-2 space-y-2">
                  <input type="hidden" name="tareaId" value={t.id} />
                  <select name="sentido" className="campo">
                    <option value="bloqueada_por">Esta tarea está bloqueada por…</option>
                    <option value="bloquea_a">Esta tarea bloquea a…</option>
                  </select>
                  <select name="otraId" required className="campo" defaultValue="">
                    <option value="" disabled>Elegir tarea abierta…</option>
                    {candidatas.map((c) => (
                      <option key={c.id} value={c.id}>#{c.id} {c.padreId ? "↳ " : ""}{c.titulo.slice(0, 70)}</option>
                    ))}
                  </select>
                  <button className="btn-secundario w-full">Conectar</button>
                </form>
              </details>
            </div>
          </Bloque>

          <Bloque titulo="Historial">
            <ol className="max-h-96 space-y-2 overflow-y-auto text-xs">
              {hist.map(({ h, usuario }) => (
                <li key={h.id} className="border-l-2 border-slate-200 pl-3">
                  <div className="text-slate-400">{formatoFechaHora(h.creadoEn)} · {usuario ?? "Sistema"}</div>
                  <div className="text-slate-700">
                    <strong>{h.campo}</strong>
                    {h.valorAnterior && <>: <span className="line-through">{h.valorAnterior}</span></>}
                    {h.valorNuevo && <> → {h.valorNuevo}</>}
                  </div>
                </li>
              ))}
              {hist.length === 0 && <li className="text-slate-500">Sin cambios registrados.</li>}
            </ol>
          </Bloque>

          {puedeBorrar && (
            <form action={eliminarTarea}>
              <input type="hidden" name="id" value={t.id} />
              <button className="btn-peligro w-full">Eliminar tarea{subtareas.length ? " y sus subtareas" : ""}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

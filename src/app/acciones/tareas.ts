"use server";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  adjuntos,
  barrios,
  contrapartes,
  correos,
  dependencias,
  etiquetas,
  notas,
  tareaContrapartes,
  tareaEtiquetas,
  tareas,
  tiposTarea,
  usuarios,
  type EstadoTarea,
  type Importancia,
} from "@/db/schema";
import { requerirUsuario } from "@/lib/auth";
import { borrarArchivo, guardarArchivo, leerEncabezadosEml, TAMANO_MAXIMO } from "@/lib/archivos";
import { ESTADOS, ESTADOS_CERRADOS, infoEstado, infoImportancia } from "@/lib/constantes";
import { hoy, plazoPorDefecto } from "@/lib/fechas";
import { barrioDePunto } from "@/lib/geo";
import { registrar } from "@/lib/historial";
import { columnasListado } from "@/lib/tareas";
import type { EstadoForm } from "./auth";

const txt = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const num = (fd: FormData, k: string) => {
  const v = txt(fd, k);
  return v && !isNaN(Number(v)) ? Number(v) : null;
};
const fecha = (fd: FormData, k: string) => {
  const v = txt(fd, k);
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

async function nombreDe(tabla: "barrio" | "tipo" | "usuario", id: number | null) {
  if (!id) return null;
  if (tabla === "barrio") return (await db.select({ n: barrios.nombre }).from(barrios).where(eq(barrios.id, id)))[0]?.n;
  if (tabla === "tipo") return (await db.select({ n: tiposTarea.nombre }).from(tiposTarea).where(eq(tiposTarea.id, id)))[0]?.n;
  return (await db.select({ n: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, id)))[0]?.n;
}

export async function asignarEtiquetas(tareaId: number, nombres: string[]) {
  const limpias = [...new Set(nombres.map((n) => n.trim()).filter(Boolean))];
  await db.delete(tareaEtiquetas).where(eq(tareaEtiquetas.tareaId, tareaId));
  if (!limpias.length) return;
  await db.insert(etiquetas).values(limpias.map((nombre) => ({ nombre }))).onConflictDoNothing();
  const filas = await db.select().from(etiquetas).where(inArray(etiquetas.nombre, limpias));
  await db.insert(tareaEtiquetas).values(filas.map((e) => ({ tareaId, etiquetaId: e.id }))).onConflictDoNothing();
}

export async function guardarTarea(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await requerirUsuario();
  const id = num(fd, "id");
  const titulo = txt(fd, "titulo");
  if (!titulo) return { error: "El título es obligatorio." };
  const estado = (txt(fd, "estado") ?? "pendiente") as EstadoTarea;
  if (!ESTADOS.some((e) => e.valor === estado)) return { error: "Estado no válido." };
  const fechaIngreso = fecha(fd, "fechaIngreso") ?? hoy();
  const cerrado = ESTADOS_CERRADOS.includes(estado);

  const datos = {
    padreId: num(fd, "padreId"),
    titulo,
    tema: txt(fd, "tema"),
    descripcion: txt(fd, "descripcion"),
    tipoId: num(fd, "tipoId"),
    estado,
    importancia: (txt(fd, "importancia") ?? "media") as Importancia,
    esNudo: fd.get("esNudo") === "on",
    barrioId: num(fd, "barrioId"),
    direccion: txt(fd, "direccion"),
    lat: num(fd, "lat"),
    lng: num(fd, "lng"),
    responsableId: num(fd, "responsableId"),
    fechaIngreso,
    fechaProblema: fecha(fd, "fechaProblema"),
    fechaTermino: fecha(fd, "fechaTermino") ?? plazoPorDefecto(fechaIngreso),
    fechaCierre: cerrado ? (fecha(fd, "fechaCierre") ?? hoy()) : null,
    resultado: txt(fd, "resultado"),
  };
  if (!datos.barrioId && datos.lat != null && datos.lng != null) datos.barrioId = await barrioDePunto(datos.lat, datos.lng);
  if (datos.fechaProblema && datos.fechaProblema > fechaIngreso)
    return { error: "La fecha real del problema no puede ser posterior a la fecha de ingreso." };

  const etiquetasTxt = (txt(fd, "etiquetas") ?? "").split(",");
  let tareaId: number;

  if (id) {
    const [antes] = await db.select().from(tareas).where(eq(tareas.id, id));
    if (!antes) return { error: "La tarea no existe." };
    await db.update(tareas).set({ ...datos, padreId: antes.padreId, actualizadoEn: new Date() }).where(eq(tareas.id, id));
    tareaId = id;
    const cambios: [string, unknown, unknown][] = [
      ["Título", antes.titulo, datos.titulo],
      ["Tema", antes.tema, datos.tema],
      ["Estado", infoEstado(antes.estado).etiqueta, infoEstado(datos.estado).etiqueta],
      ["Importancia", infoImportancia(antes.importancia).etiqueta, infoImportancia(datos.importancia).etiqueta],
      ["Tarea nudo", antes.esNudo ? "Sí" : "No", datos.esNudo ? "Sí" : "No"],
      ["Macrosector", await nombreDe("barrio", antes.barrioId), await nombreDe("barrio", datos.barrioId)],
      ["Tipo", await nombreDe("tipo", antes.tipoId), await nombreDe("tipo", datos.tipoId)],
      ["Responsable", await nombreDe("usuario", antes.responsableId), await nombreDe("usuario", datos.responsableId)],
      ["Dirección", antes.direccion, datos.direccion],
      ["Ubicación", antes.lat != null ? `${antes.lat?.toFixed(5)}, ${antes.lng?.toFixed(5)}` : null, datos.lat != null ? `${datos.lat?.toFixed(5)}, ${datos.lng?.toFixed(5)}` : null],
      ["Fecha de ingreso", antes.fechaIngreso, datos.fechaIngreso],
      ["Fecha real del problema", antes.fechaProblema, datos.fechaProblema],
      ["Fecha de término", antes.fechaTermino, datos.fechaTermino],
      ["Fecha de cierre", antes.fechaCierre, datos.fechaCierre],
      ["Resultado", antes.resultado, datos.resultado],
    ];
    for (const [campo, a, d] of cambios) await registrar(id, u.id, campo, a, d);
    if ((antes.descripcion ?? null) !== datos.descripcion) await registrar(id, u.id, "Descripción", null, "Se editó la descripción");
  } else {
    const [nueva] = await db.insert(tareas).values({ ...datos, creadoPorId: u.id, origen: "formulario" }).returning();
    tareaId = nueva.id;
    await registrar(tareaId, u.id, "Creación", null, `Tarea creada (${infoEstado(datos.estado).etiqueta})`);
    if (datos.padreId) {
      await registrar(datos.padreId, u.id, "Subtarea", null, `Se agregó la subtarea «${titulo}»`);
      const contraparteId = num(fd, "contraparteId");
      if (contraparteId) await db.insert(tareaContrapartes).values({ tareaId, contraparteId }).onConflictDoNothing();
    }
  }
  await asignarEtiquetas(tareaId, etiquetasTxt);
  revalidatePath("/", "layout");
  redirect(`/tareas/${datos.padreId && !id ? datos.padreId : tareaId}`);
}

export type ResultadoEstado = { ok: true; estado: EstadoTarea } | { ok: false; error: string };

/**
 * Cambia el estado de una tarea. Se llama directamente desde los botones (no con
 * un <form> con varios botones, porque el valor del botón apretado no llegaba al servidor).
 */
export async function fijarEstado(id: number, estado: EstadoTarea): Promise<ResultadoEstado> {
  const u = await requerirUsuario();
  if (!Number.isInteger(id) || !ESTADOS.some((e) => e.valor === estado)) return { ok: false, error: "Estado no válido." };
  const [antes] = await db.select().from(tareas).where(eq(tareas.id, id));
  if (!antes) return { ok: false, error: "La tarea ya no existe." };
  if (antes.estado === estado) return { ok: true, estado };
  const cerrado = ESTADOS_CERRADOS.includes(estado);
  const fechaCierre = cerrado ? (antes.fechaCierre ?? hoy()) : null;
  await db.update(tareas).set({ estado, fechaCierre, actualizadoEn: new Date() }).where(eq(tareas.id, id));
  await registrar(id, u.id, "Estado", infoEstado(antes.estado).etiqueta, infoEstado(estado).etiqueta);
  if (antes.fechaCierre !== fechaCierre) await registrar(id, u.id, "Fecha de cierre", antes.fechaCierre, fechaCierre);
  revalidatePath("/", "layout");
  return { ok: true, estado };
}

/** Datos para la ventana emergente (pop-up) de una tarea. */
export async function resumenTarea(id: number) {
  await requerirUsuario();
  if (!Number.isInteger(id)) return null;
  const [fila] = await db
    .select({ ...columnasListado, descripcion: tareas.descripcion, resultado: tareas.resultado, origen: tareas.origen })
    .from(tareas)
    .leftJoin(barrios, eq(barrios.id, tareas.barrioId))
    .leftJoin(tiposTarea, eq(tiposTarea.id, tareas.tipoId))
    .leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
    .where(eq(tareas.id, id));
  if (!fila) return null;
  const [padre, ultimasNotas, cps] = await Promise.all([
    fila.padreId ? db.select({ id: tareas.id, titulo: tareas.titulo }).from(tareas).where(eq(tareas.id, fila.padreId)).then((r) => r[0] ?? null) : null,
    db
      .select({ id: notas.id, texto: notas.texto, creadoEn: notas.creadoEn, autor: usuarios.nombre })
      .from(notas)
      .leftJoin(usuarios, eq(usuarios.id, notas.autorId))
      .where(eq(notas.tareaId, id))
      .orderBy(desc(notas.creadoEn))
      .limit(3),
    db
      .select({ area: contrapartes.area, nombre: contrapartes.nombre })
      .from(tareaContrapartes)
      .innerJoin(contrapartes, eq(contrapartes.id, tareaContrapartes.contraparteId))
      .where(eq(tareaContrapartes.tareaId, id)),
  ]);
  return { ...fila, padre, notas: ultimasNotas, contrapartes: cps };
}

export type ResumenTarea = NonNullable<Awaited<ReturnType<typeof resumenTarea>>>;

/** Nota rápida desde la ventana emergente. */
export async function agregarNotaRapida(tareaId: number, texto: string): Promise<boolean> {
  const u = await requerirUsuario();
  const limpio = texto.trim();
  if (!Number.isInteger(tareaId) || !limpio) return false;
  await db.insert(notas).values({ tareaId, autorId: u.id, texto: limpio });
  await db.update(tareas).set({ actualizadoEn: new Date() }).where(eq(tareas.id, tareaId));
  revalidatePath(`/tareas/${tareaId}`);
  return true;
}

export async function eliminarTarea(fd: FormData) {
  const u = await requerirUsuario();
  const id = Number(fd.get("id"));
  const [t] = await db.select().from(tareas).where(eq(tareas.id, id));
  if (!t) return;
  if (u.rol !== "administrador" && t.creadoPorId !== u.id) return;
  const archivos = await db
    .select({ url: adjuntos.blobUrl })
    .from(adjuntos)
    .where(sql`${adjuntos.tareaId} IN (WITH RECURSIVE arbol AS (SELECT id FROM tareas WHERE id = ${id} UNION ALL SELECT t.id FROM tareas t JOIN arbol a ON t.padre_id = a.id) SELECT id FROM arbol)`);
  for (const a of archivos) await borrarArchivo(a.url);
  await db.delete(tareas).where(eq(tareas.id, id));
  revalidatePath("/", "layout");
  redirect(t.padreId ? `/tareas/${t.padreId}` : "/tareas");
}

export async function agregarNota(fd: FormData) {
  const u = await requerirUsuario();
  const tareaId = Number(fd.get("tareaId"));
  const texto = txt(fd, "texto");
  if (!texto) return;
  await db.insert(notas).values({ tareaId, autorId: u.id, texto });
  await db.update(tareas).set({ actualizadoEn: new Date() }).where(eq(tareas.id, tareaId));
  revalidatePath(`/tareas/${tareaId}`);
}

export async function eliminarNota(fd: FormData) {
  const u = await requerirUsuario();
  const id = Number(fd.get("id"));
  const [n] = await db.select().from(notas).where(eq(notas.id, id));
  if (!n || (n.autorId !== u.id && u.rol !== "administrador")) return;
  await db.delete(notas).where(eq(notas.id, id));
  revalidatePath(`/tareas/${n.tareaId}`);
}

export async function vincularContraparte(fd: FormData) {
  const u = await requerirUsuario();
  const tareaId = Number(fd.get("tareaId"));
  let contraparteId = num(fd, "contraparteId");
  const area = txt(fd, "area");
  if (!contraparteId && area) {
    const [c] = await db
      .insert(contrapartes)
      .values({ area, nombre: txt(fd, "nombre"), contacto: txt(fd, "contacto") })
      .returning();
    contraparteId = c.id;
  }
  if (!contraparteId) return;
  await db.insert(tareaContrapartes).values({ tareaId, contraparteId, rol: txt(fd, "rol") }).onConflictDoNothing();
  const [c] = await db.select().from(contrapartes).where(eq(contrapartes.id, contraparteId));
  await registrar(tareaId, u.id, "Contraparte", null, [c.area, c.nombre].filter(Boolean).join(" – "));
  revalidatePath(`/tareas/${tareaId}`);
}

export async function desvincularContraparte(fd: FormData) {
  const u = await requerirUsuario();
  const tareaId = Number(fd.get("tareaId"));
  const contraparteId = Number(fd.get("contraparteId"));
  const [c] = await db.select().from(contrapartes).where(eq(contrapartes.id, contraparteId));
  await db
    .delete(tareaContrapartes)
    .where(and(eq(tareaContrapartes.tareaId, tareaId), eq(tareaContrapartes.contraparteId, contraparteId)));
  if (c) await registrar(tareaId, u.id, "Contraparte", [c.area, c.nombre].filter(Boolean).join(" – "), null);
  revalidatePath(`/tareas/${tareaId}`);
}

/** Crea una interconexión: `nudoId` bloquea a `bloqueadaId`. */
export async function agregarDependencia(fd: FormData) {
  const u = await requerirUsuario();
  const tareaId = Number(fd.get("tareaId"));
  const otraId = num(fd, "otraId");
  const sentido = String(fd.get("sentido")); // "bloqueada_por" | "bloquea_a"
  if (!otraId || otraId === tareaId) return;
  const [otra] = await db.select().from(tareas).where(eq(tareas.id, otraId));
  if (!otra) return;
  const [nudoId, bloqueadaId] = sentido === "bloquea_a" ? [tareaId, otraId] : [otraId, tareaId];
  // Evitar ciclos simples
  const ciclo = await db
    .select()
    .from(dependencias)
    .where(and(eq(dependencias.nudoId, bloqueadaId), eq(dependencias.bloqueadaId, nudoId)));
  if (ciclo.length) return;
  await db.insert(dependencias).values({ nudoId, bloqueadaId }).onConflictDoNothing();
  await db.update(tareas).set({ esNudo: true }).where(eq(tareas.id, nudoId));
  await registrar(bloqueadaId, u.id, "Bloqueada por", null, `#${nudoId}`);
  await registrar(nudoId, u.id, "Bloquea a", null, `#${bloqueadaId}`);
  revalidatePath("/", "layout");
}

export async function quitarDependencia(fd: FormData) {
  const u = await requerirUsuario();
  const nudoId = Number(fd.get("nudoId"));
  const bloqueadaId = Number(fd.get("bloqueadaId"));
  await db.delete(dependencias).where(and(eq(dependencias.nudoId, nudoId), eq(dependencias.bloqueadaId, bloqueadaId)));
  await registrar(bloqueadaId, u.id, "Bloqueada por", `#${nudoId}`, null);
  revalidatePath("/", "layout");
}

export async function subirAdjuntos(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await requerirUsuario();
  const tareaId = Number(fd.get("tareaId"));
  const archivos = fd.getAll("archivos").filter((a): a is File => a instanceof File && a.size > 0);
  if (!archivos.length) return { error: "Elige al menos un archivo." };
  for (const a of archivos) {
    if (a.size > TAMANO_MAXIMO) return { error: `«${a.name}» supera los 4 MB.` };
  }
  for (const a of archivos) {
    const g = await guardarArchivo(a);
    const [adj] = await db
      .insert(adjuntos)
      .values({ tareaId, nombre: a.name, tipoMime: a.type || null, tamano: a.size, ...g, subidoPorId: u.id })
      .returning();
    if (/\.eml$/i.test(a.name)) {
      const enc = leerEncabezadosEml(Buffer.from(await a.arrayBuffer()));
      await db.insert(correos).values({ tareaId, ...enc, asunto: enc.asunto ?? a.name, adjuntoId: adj.id, subidoPorId: u.id });
    }
    await registrar(tareaId, u.id, "Adjunto", null, a.name);
  }
  revalidatePath(`/tareas/${tareaId}`);
  return { ok: `${archivos.length} archivo(s) adjuntado(s).` };
}

export async function eliminarAdjunto(fd: FormData) {
  const u = await requerirUsuario();
  const id = Number(fd.get("id"));
  const [a] = await db.select().from(adjuntos).where(eq(adjuntos.id, id));
  if (!a) return;
  await borrarArchivo(a.blobUrl);
  await db.delete(correos).where(eq(correos.adjuntoId, id));
  await db.delete(adjuntos).where(eq(adjuntos.id, id));
  await registrar(a.tareaId, u.id, "Adjunto", a.nombre, null);
  revalidatePath(`/tareas/${a.tareaId}`);
}

export async function agregarCorreo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await requerirUsuario();
  const tareaId = Number(fd.get("tareaId"));
  const enlace = txt(fd, "enlace");
  const archivo = fd.get("eml");
  const tieneArchivo = archivo instanceof File && archivo.size > 0;
  if (!enlace && !tieneArchivo) return { error: "Pega un enlace al correo o adjunta el archivo .eml." };
  if (enlace && !/^https?:\/\//i.test(enlace)) return { error: "El enlace debe comenzar con http:// o https://" };
  let enc: ReturnType<typeof leerEncabezadosEml> = { asunto: null, remitente: null, fecha: null };
  let adjuntoId: number | null = null;
  if (tieneArchivo) {
    if (archivo.size > TAMANO_MAXIMO) return { error: "El correo supera los 4 MB. Usa un enlace en su lugar." };
    if (/\.eml$/i.test(archivo.name)) enc = leerEncabezadosEml(Buffer.from(await archivo.arrayBuffer()));
    const g = await guardarArchivo(archivo);
    const [adj] = await db
      .insert(adjuntos)
      .values({ tareaId, nombre: archivo.name, tipoMime: archivo.type || "message/rfc822", tamano: archivo.size, ...g, subidoPorId: u.id })
      .returning();
    adjuntoId = adj.id;
  }
  const asunto = txt(fd, "asunto") ?? enc.asunto ?? (tieneArchivo ? archivo.name : "Correo");
  await db.insert(correos).values({
    tareaId,
    asunto,
    remitente: txt(fd, "remitente") ?? enc.remitente,
    fecha: enc.fecha ?? (fecha(fd, "fecha") ? new Date(fecha(fd, "fecha") + "T12:00:00") : null),
    enlace,
    adjuntoId,
    subidoPorId: u.id,
  });
  await registrar(tareaId, u.id, "Correo", null, asunto);
  revalidatePath(`/tareas/${tareaId}`);
  return { ok: "Correo asociado." };
}

export async function eliminarCorreo(fd: FormData) {
  await requerirUsuario();
  const id = Number(fd.get("id"));
  const [c] = await db.select().from(correos).where(eq(correos.id, id));
  if (!c) return;
  await db.delete(correos).where(eq(correos.id, id));
  if (c.adjuntoId) {
    const [a] = await db.select().from(adjuntos).where(eq(adjuntos.id, c.adjuntoId));
    if (a) {
      await borrarArchivo(a.blobUrl);
      await db.delete(adjuntos).where(eq(adjuntos.id, a.id));
    }
  }
  revalidatePath(`/tareas/${c.tareaId}`);
}

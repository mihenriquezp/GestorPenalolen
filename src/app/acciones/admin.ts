"use server";

import { and, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { barrios, historial, tareas, usuarios } from "@/db/schema";
import { fijarResponsablePorDefecto, responsablePorDefecto } from "@/lib/ajustes";
import { requerirAdmin } from "@/lib/auth";
import { ESTADOS_CERRADOS } from "@/lib/constantes";
import { dominioPermitido, normalizarEmail, textoDominios } from "@/lib/correo-dominio";
import { enviarCorreo, plantillaEnlace } from "@/lib/email";
import { asignarBarriosPorPunto, extraerPoligonos } from "@/lib/geo";
import { importarExcel, type ResultadoImportacion } from "@/lib/importar-excel";
import { crearToken } from "@/lib/tokens";
import { consolidarContrapartes, ErrorUnion, juntarAlias, unirPersonas as unirEnBase } from "@/lib/unir-personas";
import type { EstadoForm } from "./auth";

const t = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

export async function crearUsuario(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  await requerirAdmin();
  const nombre = t(fd, "nombre");
  if (!nombre) return { error: "El nombre es obligatorio." };
  const emailCrudo = t(fd, "email");
  const email = emailCrudo ? normalizarEmail(emailCrudo) : null;
  if (email && !dominioPermitido(email)) return { error: `El correo debe ser ${textoDominios()}.` };
  if (email) {
    const [ya] = await db.select().from(usuarios).where(sql`lower(${usuarios.email}) = ${email}`);
    if (ya) return { error: "Ya existe un usuario con ese correo." };
  }
  await db.insert(usuarios).values({
    nombre,
    cargo: t(fd, "cargo"),
    email,
    rol: t(fd, "rol") === "administrador" ? "administrador" : "gestor",
    estado: "sin_cuenta",
  });
  revalidatePath("/admin/usuarios");
  return { ok: `«${nombre}» quedó disponible. Ahora puede entrar a «Crear mi cuenta» y elegir su nombre.` };
}

export async function actualizarUsuario(fd: FormData) {
  const yo = await requerirAdmin();
  const id = Number(fd.get("id"));
  const accion = String(fd.get("accion"));
  if (id === yo.id && ["desactivar", "rol_gestor", "eliminar"].includes(accion)) return;
  if (accion === "rol_admin") await db.update(usuarios).set({ rol: "administrador" }).where(eq(usuarios.id, id));
  if (accion === "rol_gestor") await db.update(usuarios).set({ rol: "gestor" }).where(eq(usuarios.id, id));
  if (accion === "desactivar") await db.update(usuarios).set({ estado: "inactivo" }).where(eq(usuarios.id, id));
  if (accion === "reactivar") {
    const [u] = await db.select().from(usuarios).where(eq(usuarios.id, id));
    await db.update(usuarios).set({ estado: u?.passwordHash ? "activo" : "sin_cuenta" }).where(eq(usuarios.id, id));
  }
  if (accion === "liberar") {
    // Deshace un registro pendiente (p. ej. alguien eligió el usuario equivocado).
    await db.update(usuarios).set({ estado: "sin_cuenta", email: null }).where(and(eq(usuarios.id, id), eq(usuarios.estado, "pendiente")));
  }
  if (accion === "renombrar") {
    const nombre = t(fd, "nombre");
    const alias = juntarAlias(nombre ?? "", (t(fd, "alias") ?? "").split(","));
    if (nombre) {
      await db.update(usuarios).set({ nombre, cargo: t(fd, "cargo"), alias }).where(eq(usuarios.id, id));
      await consolidarContrapartes(db, { nombre, alias });
    }
  }
  if (accion === "eliminar") {
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(tareas).where(eq(tareas.responsableId, id));
    if (n === 0 && id !== yo.id) await db.delete(usuarios).where(and(eq(usuarios.id, id), ne(usuarios.estado, "activo")));
  }
  revalidatePath("/admin/usuarios");
}

/** Genera un enlace de activación nuevo y lo intenta enviar por correo. */
export async function generarEnlace(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  await requerirAdmin();
  const id = Number(fd.get("id"));
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, id));
  if (!u?.email) return { error: "Ese usuario no tiene correo todavía." };
  const { enlace } = await crearToken(u.id, u.email, u.estado === "activo" ? "recuperar" : "registro");
  const enviado = await enviarCorreo(
    u.email,
    "Activa tu cuenta – Gestor Territorial Peñalolén",
    plantillaEnlace(u.nombre, "Usa este enlace para confirmar tu correo y crear tu contraseña.", enlace, "Activar mi cuenta"),
  );
  return { ok: (enviado ? "Correo enviado. " : "No se pudo enviar el correo; compártele este enlace: ") + enlace };
}

export async function guardarBarrio(fd: FormData) {
  await requerirAdmin();
  const id = Number(fd.get("id"));
  const datos = {
    codigo: (t(fd, "codigo") ?? "").toUpperCase(),
    nombre: t(fd, "nombre") ?? "",
    color: t(fd, "color") ?? "#2563eb",
    alias: (t(fd, "alias") ?? "").split(",").map((a) => a.trim()).filter(Boolean),
  };
  if (!datos.codigo || !datos.nombre) return;
  if (id) await db.update(barrios).set(datos).where(eq(barrios.id, id));
  else await db.insert(barrios).values(datos).onConflictDoNothing();
  revalidatePath("/", "layout");
}

export async function eliminarBarrio(fd: FormData) {
  await requerirAdmin();
  const id = Number(fd.get("id"));
  await db.update(tareas).set({ barrioId: null }).where(eq(tareas.barrioId, id));
  await db.delete(barrios).where(eq(barrios.id, id));
  revalidatePath("/", "layout");
}

export async function subirGeojson(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  await requerirAdmin();
  const archivo = fd.get("archivo");
  if (!(archivo instanceof File) || !archivo.size) return { error: "Elige un archivo .geojson o .json." };
  let geo: unknown;
  try {
    geo = JSON.parse(await archivo.text());
  } catch {
    return { error: "El archivo no es un GeoJSON válido. Si es un .shp o .kml, conviértelo a GeoJSON (p. ej. en mapshaper.org)." };
  }
  const campo = t(fd, "campo");
  const poligonos = extraerPoligonos(geo, campo);
  if (!poligonos.length) return { error: "No se encontraron polígonos en el archivo." };
  const existentes = await db.select().from(barrios);
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
  let actualizados = 0;
  let creados = 0;
  const paleta = ["#2563eb", "#16a34a", "#ea580c", "#9333ea", "#db2777", "#0891b2", "#ca8a04", "#4f46e5", "#be123c", "#0d9488"];
  for (const p of poligonos) {
    const n = norm(p.nombre);
    const b = existentes.find((b) => norm(b.codigo) === n || norm(b.nombre) === n || b.alias.some((a) => norm(a) === n));
    if (b) {
      await db.update(barrios).set({ geometria: p.geometria }).where(eq(barrios.id, b.id));
      actualizados++;
    } else if (fd.get("crear") === "on") {
      const codigo = p.nombre.slice(0, 24).toUpperCase();
      await db
        .insert(barrios)
        .values({ codigo, nombre: p.nombre, geometria: p.geometria, color: paleta[(existentes.length + creados) % paleta.length] })
        .onConflictDoNothing();
      creados++;
    }
  }
  const asignadas = await asignarBarriosPorPunto();
  revalidatePath("/", "layout");
  return {
    ok: `${poligonos.length} polígono(s) leído(s): ${actualizados} macrosector(es) actualizado(s), ${creados} creado(s). ${asignadas} tarea(s) con punto en el mapa quedaron asignadas a su macrosector.`,
  };
}

export async function importarDesdeExcel(_: EstadoForm, fd: FormData): Promise<EstadoForm & { resultado?: ResultadoImportacion }> {
  const yo = await requerirAdmin();
  const archivo = fd.get("archivo");
  if (!(archivo instanceof File) || !archivo.size) return { error: "Elige el archivo Excel (.xlsx)." };
  try {
    const resultado = await importarExcel(db, Buffer.from(await archivo.arrayBuffer()), {
      modo: (["actualizar", "reemplazar", "agregar"] as const).find((m) => m === fd.get("modo")) ?? "actualizar",
      limpiarOtrasHojas: fd.get("limpiarOtrasHojas") === "on",
      mesaSeguridad: fd.get("mesaSeguridad") === "on",
      creadoPorId: yo.id,
      responsablePorDefecto: fd.has("responsableId") ? (Number(fd.get("responsableId")) || null) : await responsablePorDefecto(),
    });
    revalidatePath("/", "layout");
    const borradas = resultado.eliminadasOtrasHojas ? ` Se eliminaron ${resultado.eliminadasOtrasHojas} tareas que venían de otras hojas.` : "";
    const m = resultado.mesa;
    const mesa = !m
      ? ""
      : m.hoja
        ? ` Mesa de seguridad: ${m.nuevos} temas nuevos y ${m.actualizados} actualizados.`
        : " No se encontró la hoja «Mesa de seguridad».";
    return { ok: `Hoja «${resultado.hojaLeida}»: ${resultado.tareas} tareas nuevas y ${resultado.actualizadas} actualizadas.${borradas}${mesa}`, resultado };
  } catch (e) {
    console.error(e);
    return { error: "No se pudo leer el Excel. Revisa que sea .xlsx y tenga las hojas esperadas." };
  }
}

/** Define quién queda a cargo de las tareas nuevas o importadas sin responsable. */
export async function guardarResponsablePorDefecto(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  await requerirAdmin();
  const id = Number(fd.get("responsableId")) || null;
  let nombre = "nadie";
  if (id) {
    const [u] = await db.select().from(usuarios).where(eq(usuarios.id, id));
    if (!u || u.estado === "inactivo") return { error: "Esa persona no existe o está desactivada." };
    nombre = u.nombre;
  }
  await fijarResponsablePorDefecto(id);
  revalidatePath("/", "layout");
  return { ok: id ? `Listo: las tareas nuevas sin responsable quedarán a cargo de ${nombre}.` : "Listo: las tareas nuevas quedarán sin responsable." };
}

/** Pasa en bloque las tareas de una persona a otra (queda registrado en el historial de cada tarea). */
export async function reasignarTareas(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirAdmin();
  const desde = Number(fd.get("desdeId")) || null;
  const hacia = Number(fd.get("haciaId")) || null;
  if (!desde) return { error: "Elige de quién son las tareas que quieres pasar." };
  if (desde === hacia) return { error: "Elige dos personas distintas." };
  const [origen] = await db.select().from(usuarios).where(eq(usuarios.id, desde));
  const [destino] = hacia ? await db.select().from(usuarios).where(eq(usuarios.id, hacia)) : [];
  if (!origen || (hacia && !destino)) return { error: "No se encontró a una de las personas." };
  const condiciones = [eq(tareas.responsableId, desde)];
  if (fd.get("soloAbiertas") === "on") condiciones.push(notInArray(tareas.estado, ESTADOS_CERRADOS));
  const ids = (await db.select({ id: tareas.id }).from(tareas).where(and(...condiciones))).map((r) => r.id);
  if (!ids.length) return { ok: `${origen.nombre} no tiene tareas para pasar.` };
  await db.update(tareas).set({ responsableId: hacia, actualizadoEn: new Date() }).where(inArray(tareas.id, ids));
  await db.insert(historial).values(
    ids.map((tareaId) => ({ tareaId, usuarioId: yo.id, campo: "Responsable", valorAnterior: origen.nombre, valorNuevo: destino?.nombre ?? null })),
  );
  revalidatePath("/", "layout");
  return { ok: `Se pasaron ${ids.length} tarea(s) de ${origen.nombre} a ${destino?.nombre ?? "«sin responsable»"}.` };
}

/** Une varias personas que son la misma (p. ej. «Santi», «Santiago», «Santiago Vargas») en una sola. */
export async function unirPersonas(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const yo = await requerirAdmin();
  const principalId = Number(fd.get("principalId")) || null;
  const otros = fd.getAll("otrosIds").map(Number).filter((id) => id && id !== principalId);
  if (!principalId) return { error: "Elige cuál es el nombre principal." };
  if (!otros.length) return { error: "Marca al menos otro nombre que sea la misma persona." };
  if (otros.includes(yo.id)) return { error: "No puedes unir tu propia cuenta dentro de otra persona: elígete como principal." };
  try {
    const r = await unirEnBase(db, principalId, otros, yo.id);
    revalidatePath("/", "layout");
    return {
      ok: `Listo: ${r.unidas.join(", ")} ahora es ${r.principal}. Se pasaron ${r.tareas} tarea(s)${r.contrapartes ? ` y se quitaron ${r.contrapartes} contraparte(s) repetida(s)` : ""}. Al importar el Excel, esos nombres se reconocerán como ${r.principal}.`,
    };
  } catch (e) {
    if (e instanceof ErrorUnion) return { error: e.message };
    console.error(e);
    return { error: "No se pudo unir a las personas. No se cambió nada." };
  }
}

"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { mesaSeguridad, type EstadoTarea } from "@/db/schema";
import { requerirUsuario } from "@/lib/auth";
import { ESTADOS, ESTADOS_CERRADOS } from "@/lib/constantes";
import { hoy } from "@/lib/fechas";
import type { EstadoForm } from "./auth";

const txt = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

/** Crea o edita un tema de la Mesa de seguridad. */
export async function guardarTemaMesa(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await requerirUsuario();
  const id = Number(txt(fd, "id")) || null;
  const tema = txt(fd, "tema");
  if (!tema) return { error: "El tema es obligatorio." };
  const estado = (txt(fd, "estado") ?? "pendiente") as EstadoTarea;
  if (!ESTADOS.some((e) => e.valor === estado)) return { error: "Estado no válido." };
  const f = txt(fd, "fecha");
  const cerrado = ESTADOS_CERRADOS.includes(estado);
  const datos = {
    fecha: f && /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : null,
    tema: tema.slice(0, 300),
    accion: txt(fd, "accion"),
    barrioId: Number(txt(fd, "barrioId")) || null,
    sector: null,
    direccion: txt(fd, "direccion"),
    descripcion: txt(fd, "descripcion"),
    seguimiento: txt(fd, "seguimiento"),
    estado,
  };
  if (id) {
    const [antes] = await db.select().from(mesaSeguridad).where(eq(mesaSeguridad.id, id));
    if (!antes) return { error: "Este tema ya no existe." };
    await db
      .update(mesaSeguridad)
      .set({
        ...datos,
        // Si el sector venía escrito a mano desde el Excel y no se eligió macrosector, se conserva.
        sector: datos.barrioId ? null : antes.sector,
        fechaCierre: cerrado ? (antes.fechaCierre ?? hoy()) : null,
        editado: true,
        actualizadoEn: new Date(),
      })
      .where(eq(mesaSeguridad.id, id));
  } else {
    await db.insert(mesaSeguridad).values({ ...datos, fechaCierre: cerrado ? hoy() : null, origen: "Formulario", creadoPorId: u.id });
  }
  revalidatePath("/mesa-seguridad");
  redirect("/mesa-seguridad");
}

export type ResultadoEstadoMesa = { ok: true; estado: EstadoTarea } | { ok: false; error: string };

/** Cambia el estado desde la lista (se llama directo, sin formulario). */
export async function fijarEstadoMesa(id: number, estado: EstadoTarea): Promise<ResultadoEstadoMesa> {
  await requerirUsuario();
  if (!Number.isInteger(id) || !ESTADOS.some((e) => e.valor === estado)) return { ok: false, error: "Estado no válido." };
  const [antes] = await db.select().from(mesaSeguridad).where(eq(mesaSeguridad.id, id));
  if (!antes) return { ok: false, error: "Este tema ya no existe." };
  if (antes.estado === estado) return { ok: true, estado };
  const cerrado = ESTADOS_CERRADOS.includes(estado);
  await db
    .update(mesaSeguridad)
    .set({ estado, fechaCierre: cerrado ? (antes.fechaCierre ?? hoy()) : null, editado: true, actualizadoEn: new Date() })
    .where(eq(mesaSeguridad.id, id));
  revalidatePath("/mesa-seguridad");
  return { ok: true, estado };
}

export async function eliminarTemaMesa(fd: FormData) {
  const u = await requerirUsuario();
  const id = Number(fd.get("id"));
  const [t] = id ? await db.select().from(mesaSeguridad).where(eq(mesaSeguridad.id, id)) : [];
  // Igual que con las tareas: borra el administrador o quien lo creó.
  if (t && (u.rol === "administrador" || t.creadoPorId === u.id)) await db.delete(mesaSeguridad).where(eq(mesaSeguridad.id, id));
  revalidatePath("/mesa-seguridad");
  redirect("/mesa-seguridad");
}

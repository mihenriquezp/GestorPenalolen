"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { contrapartes } from "@/db/schema";
import { requerirUsuario } from "@/lib/auth";

const t = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};

export async function guardarContraparte(fd: FormData) {
  await requerirUsuario();
  const area = t(fd, "area");
  if (!area) return;
  const datos = { area, nombre: t(fd, "nombre"), contacto: t(fd, "contacto"), notas: t(fd, "notas") };
  const id = Number(fd.get("id"));
  if (id) await db.update(contrapartes).set(datos).where(eq(contrapartes.id, id));
  else await db.insert(contrapartes).values(datos);
  revalidatePath("/contrapartes");
}

export async function eliminarContraparte(fd: FormData) {
  await requerirUsuario();
  await db.delete(contrapartes).where(eq(contrapartes.id, Number(fd.get("id"))));
  revalidatePath("/contrapartes");
}

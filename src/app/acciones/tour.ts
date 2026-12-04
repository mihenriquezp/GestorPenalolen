"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { requerirUsuario } from "@/lib/auth";

/** Guarda, para la persona conectada, si ya vio el tour o si no quiere que se le vuelva a ofrecer. */
export async function guardarPreferenciaTour(valor: "completado" | "nunca") {
  const u = await requerirUsuario();
  if (valor !== "completado" && valor !== "nunca") return;
  await db.update(usuarios).set({ tour: valor }).where(eq(usuarios.id, u.id));
}

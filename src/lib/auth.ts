import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db";
import { usuarios, type Usuario } from "@/db/schema";
import { COOKIE_SESION, DURACION_SESION_DIAS, firmarSesion, leerSesion } from "./sesion-jwt";

export async function iniciarSesion(u: Usuario) {
  const token = await firmarSesion({ uid: u.id, rol: u.rol, nombre: u.nombre });
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_SESION_DIAS * 86400,
  });
}

export async function cerrarSesion() {
  (await cookies()).delete(COOKIE_SESION);
}

/** Usuario conectado (consultado en la base para que un cambio de rol o una baja apliquen de inmediato). */
export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  const datos = await leerSesion((await cookies()).get(COOKIE_SESION)?.value);
  if (!datos) return null;
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, datos.uid));
  if (!u || u.estado !== "activo") return null;
  return u;
});

export async function requerirUsuario(): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  return u;
}

export async function requerirAdmin(): Promise<Usuario> {
  const u = await requerirUsuario();
  if (u.rol !== "administrador") redirect("/");
  return u;
}

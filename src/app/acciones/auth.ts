"use server";

import bcrypt from "bcryptjs";
import { and, eq, ne, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { tokensVerificacion, usuarios } from "@/db/schema";
import { cerrarSesion, iniciarSesion } from "@/lib/auth";
import { dominioPermitido, normalizarEmail, textoDominios } from "@/lib/correo-dominio";
import { enviarCorreo, plantillaEnlace } from "@/lib/email";
import { crearToken, tokenVigente } from "@/lib/tokens";

export type EstadoForm = { error?: string; ok?: string } | undefined;

function porEmail(email: string) {
  return sql`lower(${usuarios.email}) = ${email}`;
}

export async function accionLogin(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const email = normalizarEmail(String(fd.get("email") ?? ""));
  const clave = String(fd.get("clave") ?? "");
  const [u] = await db.select().from(usuarios).where(porEmail(email));
  const ok = u?.passwordHash ? await bcrypt.compare(clave, u.passwordHash) : false;
  if (!u || !ok) return { error: "Correo o contraseña incorrectos." };
  if (u.estado === "pendiente") return { error: "Aún no confirmas tu correo. Revisa tu bandeja de entrada." };
  if (u.estado !== "activo") return { error: "Tu cuenta está desactivada. Habla con un administrador." };
  await iniciarSesion(u);
  redirect("/");
}

export async function accionLogout() {
  await cerrarSesion();
  redirect("/login");
}

export async function accionRegistro(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const email = normalizarEmail(String(fd.get("email") ?? ""));
  const usuarioId = Number(fd.get("usuarioId"));
  if (!dominioPermitido(email)) return { error: `Solo se aceptan correos ${textoDominios()}.` };
  if (!usuarioId) return { error: "Elige quién eres en la lista." };

  const [existente] = await db
    .select()
    .from(usuarios)
    .where(and(porEmail(email), ne(usuarios.id, usuarioId)));
  if (existente && existente.estado !== "sin_cuenta")
    return { error: "Ese correo ya está asociado a otra persona. Habla con un administrador." };

  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId));
  if (!u) return { error: "Usuario no encontrado." };
  if (u.estado === "activo" || u.estado === "inactivo")
    return { error: "Ese usuario ya tiene cuenta. Si es tuyo, usa «Olvidé mi contraseña»." };
  if (u.email && normalizarEmail(u.email) !== email && u.estado === "pendiente")
    return { error: "Otra persona ya eligió ese usuario y está confirmando su correo. Habla con un administrador." };
  if (u.email && u.estado === "sin_cuenta" && normalizarEmail(u.email) !== email)
    return { error: "Ese usuario fue reservado para otro correo. Revisa que elegiste bien o habla con un administrador." };

  await db.update(usuarios).set({ email, estado: "pendiente" }).where(eq(usuarios.id, u.id));
  const { enlace } = await crearToken(u.id, email, "registro");
  const enviado = await enviarCorreo(
    email,
    "Confirma tu correo – Gestor Territorial Peñalolén",
    plantillaEnlace(u.nombre, "Para activar tu cuenta, confirma tu correo y crea tu contraseña.", enlace, "Confirmar y crear contraseña"),
  );
  if (!enviado)
    return {
      ok: "Quedaste registrada/o, pero no pudimos enviar el correo de confirmación. Pide a un administrador tu enlace de activación (lo ve en Administración → Usuarios).",
    };
  return { ok: `Te enviamos un enlace a ${email}. Ábrelo para confirmar tu correo y crear tu contraseña.` };
}

export async function accionRecuperar(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const email = normalizarEmail(String(fd.get("email") ?? ""));
  const [u] = await db.select().from(usuarios).where(porEmail(email));
  if (u && (u.estado === "activo" || u.estado === "pendiente")) {
    const { enlace } = await crearToken(u.id, email, u.estado === "activo" ? "recuperar" : "registro");
    await enviarCorreo(
      email,
      "Crear nueva contraseña – Gestor Territorial Peñalolén",
      plantillaEnlace(u.nombre, "Recibimos una solicitud para crear una nueva contraseña.", enlace, "Crear contraseña"),
    );
  }
  return { ok: "Si el correo está registrado, te enviamos un enlace para crear una nueva contraseña." };
}

export async function accionDefinirClave(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const token = String(fd.get("token") ?? "");
  const clave = String(fd.get("clave") ?? "");
  const clave2 = String(fd.get("clave2") ?? "");
  if (clave.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };
  if (clave !== clave2) return { error: "Las contraseñas no coinciden." };
  const t = await tokenVigente(token);
  if (!t) return { error: "El enlace venció o ya fue usado. Pide uno nuevo." };
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, t.usuarioId));
  if (!u || u.estado === "inactivo" || normalizarEmail(u.email ?? "") !== normalizarEmail(t.email))
    return { error: "El enlace ya no es válido." };

  const [actualizado] = await db
    .update(usuarios)
    .set({
      passwordHash: await bcrypt.hash(clave, 10),
      estado: "activo",
      emailVerificadoEn: u.emailVerificadoEn ?? new Date(),
    })
    .where(eq(usuarios.id, u.id))
    .returning();
  await db
    .update(tokensVerificacion)
    .set({ usadoEn: new Date() })
    .where(eq(tokensVerificacion.usuarioId, u.id));
  await iniciarSesion(actualizado);
  redirect("/");
}

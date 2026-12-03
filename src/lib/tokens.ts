import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { tokensVerificacion } from "@/db/schema";
import { urlApp } from "./email";

export type Proposito = "registro" | "recuperar";

export async function crearToken(usuarioId: number, email: string, proposito: Proposito) {
  const token = randomBytes(32).toString("base64url");
  await db.insert(tokensVerificacion).values({
    token,
    usuarioId,
    email,
    proposito,
    expiraEn: new Date(Date.now() + 48 * 3600 * 1000),
  });
  return { token, enlace: `${urlApp()}/verificar?token=${token}` };
}

export async function tokenVigente(token: string) {
  const [t] = await db
    .select()
    .from(tokensVerificacion)
    .where(
      and(
        eq(tokensVerificacion.token, token),
        isNull(tokensVerificacion.usadoEn),
        gt(tokensVerificacion.expiraEn, new Date()),
      ),
    );
  return t ?? null;
}

/** Último enlace vigente de un usuario (para que un administrador pueda reenviarlo a mano). */
export async function ultimoEnlaceVigente(usuarioId: number) {
  const filas = await db
    .select()
    .from(tokensVerificacion)
    .where(
      and(
        eq(tokensVerificacion.usuarioId, usuarioId),
        isNull(tokensVerificacion.usadoEn),
        gt(tokensVerificacion.expiraEn, new Date()),
      ),
    );
  const t = filas.sort((a, b) => +b.creadoEn - +a.creadoEn)[0];
  return t ? `${urlApp()}/verificar?token=${t.token}` : null;
}

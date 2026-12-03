import { jwtVerify, SignJWT } from "jose";

export const COOKIE_SESION = "gp_sesion";
export const DURACION_SESION_DIAS = 30;

export type DatosSesion = { uid: number; rol: "administrador" | "gestor"; nombre: string };

function clave() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET debe tener al menos 32 caracteres");
  return new TextEncoder().encode(s);
}

export async function firmarSesion(datos: DatosSesion): Promise<string> {
  return new SignJWT(datos)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SESION_DIAS}d`)
    .sign(clave());
}

export async function leerSesion(token: string | undefined): Promise<DatosSesion | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave());
    return payload as unknown as DatosSesion;
  } catch {
    return null;
  }
}

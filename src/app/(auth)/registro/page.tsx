import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { textoDominios } from "@/lib/correo-dominio";
import FormRegistro from "./FormRegistro";

export const dynamic = "force-dynamic";

export default async function Registro() {
  const disponibles = await db
    .select({ id: usuarios.id, nombre: usuarios.nombre, cargo: usuarios.cargo })
    .from(usuarios)
    .where(eq(usuarios.estado, "sin_cuenta"))
    .orderBy(asc(usuarios.nombre));
  return <FormRegistro disponibles={disponibles} dominios={textoDominios()} />;
}

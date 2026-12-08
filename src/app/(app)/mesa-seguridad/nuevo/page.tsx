import { asc } from "drizzle-orm";
import { db } from "@/db";
import { barrios } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { FormularioMesa } from "@/components/mesa/FormularioMesa";
import { requerirUsuario } from "@/lib/auth";
import { hoy } from "@/lib/fechas";

export const dynamic = "force-dynamic";

export default async function NuevoTemaMesa() {
  await requerirUsuario();
  const bs = await db.select({ id: barrios.id, nombre: barrios.nombre }).from(barrios).orderBy(asc(barrios.orden), asc(barrios.nombre));
  return (
    <div className="mx-auto max-w-3xl">
      <Encabezado titulo="Nuevo tema · Mesa de seguridad" />
      <FormularioMesa barrios={bs} hoy={hoy()} />
    </div>
  );
}

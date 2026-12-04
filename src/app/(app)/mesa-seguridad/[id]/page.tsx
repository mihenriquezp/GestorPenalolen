import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { eliminarTemaMesa } from "@/app/acciones/mesa";
import { db } from "@/db";
import { barrios, mesaSeguridad } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { FormularioMesa } from "@/components/mesa/FormularioMesa";
import { requerirUsuario } from "@/lib/auth";
import { hoy } from "@/lib/fechas";

export const dynamic = "force-dynamic";

export default async function EditarTemaMesa({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [[t], bs] = await Promise.all([
    db.select().from(mesaSeguridad).where(eq(mesaSeguridad.id, id)),
    db.select({ id: barrios.id, nombre: barrios.nombre }).from(barrios).orderBy(asc(barrios.nombre)),
  ]);
  if (!t) notFound();
  const puedeBorrar = u.rol === "administrador" || t.creadoPorId === u.id;
  return (
    <div className="mx-auto max-w-3xl">
      <Encabezado titulo="Editar tema · Mesa de seguridad" bajada={t.origen?.startsWith("Excel") ? `Cargado desde el ${t.origen}` : undefined}>
        {puedeBorrar && (
          <form action={eliminarTemaMesa}>
            <input type="hidden" name="id" value={t.id} />
            <button className="btn-peligro">Eliminar</button>
          </form>
        )}
      </Encabezado>
      <FormularioMesa tema={t} barrios={bs} hoy={hoy()} />
    </div>
  );
}

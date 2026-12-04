import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { etiquetas, tareaEtiquetas, tareas } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { FormularioTarea } from "@/components/FormularioTarea";
import { requerirUsuario } from "@/lib/auth";
import { hoy } from "@/lib/fechas";
import { catalogos } from "@/lib/tareas";

export const dynamic = "force-dynamic";

export default async function EditarTarea({ params }: { params: Promise<{ id: string }> }) {
  const u = await requerirUsuario();
  const id = Number((await params).id);
  const [t] = await db.select().from(tareas).where(eq(tareas.id, id));
  if (!t) notFound();
  const [cat, ets] = await Promise.all([
    catalogos(),
    db.select({ n: etiquetas.nombre }).from(tareaEtiquetas).innerJoin(etiquetas, eq(etiquetas.id, tareaEtiquetas.etiquetaId)).where(eq(tareaEtiquetas.tareaId, id)),
  ]);
  return (
    <div className="mx-auto max-w-4xl">
      <Encabezado titulo="Editar tarea" />
      <FormularioTarea tarea={t} catalogo={cat} etiquetasActuales={ets.map((e) => e.n)} hoy={hoy()} usuarioId={u.id} />
    </div>
  );
}

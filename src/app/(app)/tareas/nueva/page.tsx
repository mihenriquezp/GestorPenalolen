import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { contrapartes, tareas } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { FormularioTarea } from "@/components/FormularioTarea";
import { requerirUsuario } from "@/lib/auth";
import { responsablePorDefecto } from "@/lib/ajustes";
import { hoy } from "@/lib/fechas";
import { catalogos } from "@/lib/tareas";

export const dynamic = "force-dynamic";

export default async function NuevaTarea({ searchParams }: { searchParams: Promise<{ padre?: string }> }) {
  const u = await requerirUsuario();
  const { padre: padreId } = await searchParams;
  const [cat, padre, cps, porDefecto] = await Promise.all([
    catalogos(),
    padreId
      ? db
          .select({ id: tareas.id, titulo: tareas.titulo, barrioId: tareas.barrioId, tipoId: tareas.tipoId, tema: tareas.tema })
          .from(tareas)
          .where(eq(tareas.id, Number(padreId)))
          .then((r) => r[0])
      : undefined,
    db.select({ id: contrapartes.id, area: contrapartes.area, nombre: contrapartes.nombre }).from(contrapartes).orderBy(asc(contrapartes.area)),
    responsablePorDefecto(),
  ]);
  // Un gestor se asigna a sí mismo; un administrador (que no gestiona tareas) usa el responsable por defecto.
  const responsableInicial = u.rol === "administrador" ? porDefecto : u.id;
  return (
    <div className="mx-auto max-w-4xl">
      <Encabezado titulo={padre ? "Nueva subtarea" : "Nueva tarea"} />
      <FormularioTarea catalogo={{ ...cat, contrapartes: cps }} padre={padre} hoy={hoy()} usuarioId={responsableInicial} />
    </div>
  );
}

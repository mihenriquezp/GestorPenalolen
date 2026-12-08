export const maxDuration = 60;

import { Encabezado } from "@/components/Encabezado";
import { requerirAdmin } from "@/lib/auth";
import { responsablePorDefecto } from "@/lib/ajustes";
import { catalogos } from "@/lib/tareas";
import { FormImportar } from "./FormImportar";

export default async function Importar() {
  await requerirAdmin();
  const [{ usuarios }, porDefecto] = await Promise.all([catalogos(), responsablePorDefecto()]);
  return (
    <div className="max-w-3xl">
      <Encabezado titulo="Importar Excel" bajada="Carga las tareas desde la planilla del equipo (formato «Tareas GESCOM»)." />
      <div className="tarjeta mb-4 space-y-2 p-4 text-sm text-slate-700">
        <p>
          Solo se lee la <strong>primera hoja</strong> del Excel (Tareas GESCOM), con las columnas: casilla de finalizada (primera columna),
          Estado, Tema, Tarea, Revisar (sigla del macrosector: LH, SL, PN…), Descripción, Fecha de Vencimiento y Gestor a cargo. La hoja <strong>Mesa de seguridad</strong> se
          carga aparte, en su propia sección (no como tareas). DIDECO, Task y las demás hojas no se importan.
        </p>
        <p className="text-slate-500">
          Como el Excel no guarda la fecha de ingreso ni la de cierre, se estiman: ingreso = vencimiento − 15 días y cierre = vencimiento.
          Las personas de «Gestor a cargo» se crean como usuarios disponibles, y «Asociados» queda como contraparte.
        </p>
      </div>
      <FormImportar usuarios={usuarios} porDefecto={porDefecto} />
    </div>
  );
}

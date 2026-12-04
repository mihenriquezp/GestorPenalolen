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
        <p>Se leen estas hojas si existen:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Tareas GESCOM</strong> y <strong>Task</strong>: Estado, Tema, Tarea, Revisar (barrio), Descripción, Fecha de Vencimiento, Gestor a cargo, Asociados.</li>
          <li><strong>Mesa de seguridad</strong>: Fecha, Tema, Acción, Sector, Dirección, Descripción.</li>
          <li><strong>DIDECO</strong>: Fecha, Tema, Acción, Estado.</li>
        </ul>
        <p className="text-slate-500">
          Como el Excel no guarda la fecha de ingreso ni la de cierre, se estiman: ingreso = vencimiento − 15 días y cierre = vencimiento.
          Las personas de «Gestor a cargo» se crean como usuarios disponibles, y «Asociados» queda como contraparte.
        </p>
      </div>
      <FormImportar usuarios={usuarios} porDefecto={porDefecto} />
    </div>
  );
}

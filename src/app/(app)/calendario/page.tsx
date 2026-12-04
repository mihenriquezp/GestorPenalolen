import Link from "next/link";
import { EnlaceTarea } from "@/components/tarea/ModalTarea";
import { and, between, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { barrios, tareas, tiposTarea, usuarios } from "@/db/schema";
import { Encabezado } from "@/components/Encabezado";
import { requerirUsuario } from "@/lib/auth";
import { hoy, MESES_LARGOS, semaforo } from "@/lib/fechas";
import { columnasListado } from "@/lib/tareas";

export const dynamic = "force-dynamic";

const COLOR = {
  vencida: "bg-rose-100 text-rose-800 border-rose-300",
  por_vencer: "bg-amber-100 text-amber-900 border-amber-300",
  en_plazo: "bg-marca-50 text-marca-700 border-marca-100",
  sin_plazo: "bg-slate-100 text-slate-600 border-slate-200",
  cerrada: "bg-slate-50 text-slate-400 border-slate-200 line-through",
};

export default async function Calendario({ searchParams }: { searchParams: Promise<{ mes?: string; mias?: string; sub?: string }> }) {
  const u = await requerirUsuario();
  const sp = await searchParams;
  const h = hoy();
  const [anio, mes] = (sp.mes && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : h.slice(0, 7)).split("-").map(Number);
  const primero = new Date(Date.UTC(anio, mes - 1, 1));
  const diasMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const desfase = (primero.getUTCDay() + 6) % 7; // lunes = 0
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const hasta = `${anio}-${String(mes).padStart(2, "0")}-${diasMes}`;

  const filas = await db
    .select(columnasListado)
    .from(tareas)
    .leftJoin(barrios, eq(barrios.id, tareas.barrioId))
    .leftJoin(tiposTarea, eq(tiposTarea.id, tareas.tipoId))
    .leftJoin(usuarios, eq(usuarios.id, tareas.responsableId))
    .where(
      and(
        between(tareas.fechaTermino, desde, hasta),
        sp.mias ? eq(tareas.responsableId, u.id) : undefined,
        sp.sub ? undefined : isNull(tareas.padreId),
      ),
    )
    .orderBy(tareas.fechaTermino);

  const porDia = new Map<number, typeof filas>();
  for (const t of filas) {
    const d = Number(t.fechaTermino!.slice(8, 10));
    porDia.set(d, [...(porDia.get(d) ?? []), t]);
  }
  const mesAnt = mes === 1 ? `${anio - 1}-12` : `${anio}-${String(mes - 1).padStart(2, "0")}`;
  const mesSig = mes === 12 ? `${anio + 1}-01` : `${anio}-${String(mes + 1).padStart(2, "0")}`;
  const qs = (m: string) => `?mes=${m}${sp.mias ? "&mias=1" : ""}${sp.sub ? "&sub=1" : ""}`;
  const celdas = Array.from({ length: Math.ceil((desfase + diasMes) / 7) * 7 }, (_, i) => i - desfase + 1);

  return (
    <>
      <Encabezado titulo="Calendario de plazos" bajada="Tareas según su fecha de término.">
        <Link href={qs(mesAnt)} className="btn-secundario">←</Link>
        <span className="btn pointer-events-none min-w-40 capitalize">{MESES_LARGOS[mes - 1]} {anio}</span>
        <Link href={qs(mesSig)} className="btn-secundario">→</Link>
        <Link href={qs(h.slice(0, 7))} className="btn-secundario">Hoy</Link>
      </Encabezado>
      <div className="mb-3 flex gap-4 text-sm">
        <Link href={`?mes=${desde.slice(0, 7)}${sp.mias ? "" : "&mias=1"}${sp.sub ? "&sub=1" : ""}`} className="flex items-center gap-2">
          <input type="checkbox" readOnly checked={!!sp.mias} /> Solo mis tareas
        </Link>
        <Link href={`?mes=${desde.slice(0, 7)}${sp.mias ? "&mias=1" : ""}${sp.sub ? "" : "&sub=1"}`} className="flex items-center gap-2">
          <input type="checkbox" readOnly checked={!!sp.sub} /> Incluir subtareas
        </Link>
      </div>
      <div className="tarjeta overflow-x-auto">
        <div className="grid min-w-[720px] grid-cols-7 text-sm">
          {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
            <div key={d} className="border-b border-slate-200 bg-slate-50 px-2 py-2 text-center text-xs font-semibold uppercase text-slate-500">{d}</div>
          ))}
          {celdas.map((d, i) => {
            const valido = d >= 1 && d <= diasMes;
            const fecha = valido ? `${desde.slice(0, 8)}${String(d).padStart(2, "0")}` : "";
            const items = valido ? (porDia.get(d) ?? []) : [];
            return (
              <div key={i} className={`min-h-28 border-b border-r border-slate-100 p-1.5 ${valido ? "" : "bg-slate-50/60"} ${fecha === h ? "bg-marca-50" : ""}`}>
                {valido && (
                  <>
                    <div className={`mb-1 text-xs font-semibold ${fecha === h ? "text-marca-700" : "text-slate-400"}`}>{d}</div>
                    <div className="space-y-1">
                      {items.slice(0, 5).map((t) => (
                        <EnlaceTarea key={t.id} id={t.id} title={t.titulo} className={`block truncate rounded border px-1.5 py-0.5 text-[11px] font-medium ${COLOR[semaforo(t, h)]}`}>
                          {t.importancia === "alta" ? "● " : ""}{t.titulo}
                        </EnlaceTarea>
                      ))}
                      {items.length > 5 && (
                        <Link href={`/tareas?estado=todas&subtareas=si`} className="block text-[11px] text-slate-500">+{items.length - 5} más</Link>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

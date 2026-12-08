import Link from "next/link";
import type { ReactNode } from "react";
import { ListaTareas } from "@/components/ListaTareas";
import { DIAS_ALERTA } from "@/lib/constantes";
import { contarTareas, listarTareas } from "@/lib/tareas";

/**
 * Cifras y listas del Panel (vencidas, por vencer, recién ingresadas, mías).
 * Con `macrosector` (código, o "sin") todo se filtra a ese macrosector: es la vista al apretar un macrosector.
 */
export async function ResumenTareas({ usuarioId, macrosector, medio }: { usuarioId: number; macrosector?: string; medio?: ReactNode }) {
  const m = macrosector ? { barrio: macrosector } : {};
  const q = macrosector ? `&barrio=${encodeURIComponent(macrosector)}` : "";
  const [pendientes, vencidas, porVencer, nuevas, mias] = await Promise.all([
    contarTareas({ estado: "pendiente", subtareas: "si", ...m }),
    listarTareas({ plazo: "vencidas", orden: "plazo", subtareas: "si", ...m }),
    listarTareas({ plazo: "por_vencer", orden: "plazo", subtareas: "si", ...m }),
    listarTareas({ plazo: "recientes", orden: "ingreso", subtareas: "si", ...m }),
    listarTareas({ responsable: "yo", orden: "plazo", subtareas: "si", ...m }, usuarioId, 30),
  ]);

  const cifras = [
    { n: pendientes, t: "Pendientes en total", corto: "Pendientes", c: "text-slate-900", href: `/tareas?estado=pendiente&subtareas=si${q}` },
    { n: vencidas.length, t: "Vencidas", corto: "Vencidas", c: "text-rose-600", href: `/tareas?plazo=vencidas&subtareas=si${q}` },
    { n: porVencer.length, t: `Vencen en ≤ ${DIAS_ALERTA} días`, corto: "Por vencer", c: "text-amber-600", href: `/tareas?plazo=por_vencer&subtareas=si${q}` },
    { n: nuevas.length, t: "Recién ingresadas", corto: "Nuevas", c: "text-sky-600", href: `/tareas?plazo=recientes&subtareas=si${q}` },
    { n: mias.length, t: "Mis tareas abiertas", corto: "Mías", c: "text-marca-700", href: `/tareas?responsable=yo&subtareas=si${q}` },
  ];

  return (
    <>
      {/* En celular: una sola fila de 5 cifras pequeñas, para dejar más espacio a las tareas. */}
      <div className="mb-4 grid grid-cols-5 gap-1.5 lg:gap-3" data-tour={macrosector ? undefined : "cifras"}>
        {cifras.map((c) => (
          <Link
            key={c.t}
            href={c.href}
            title={c.t}
            className="tarjeta px-1 py-2 text-center hover:ring-2 hover:ring-marca-100 lg:p-4 lg:text-left"
          >
            <div className={`text-xl font-bold leading-tight lg:text-3xl ${c.c}`}>{c.n}</div>
            <div className="truncate text-[11px] leading-tight text-slate-600 lg:hidden">{c.corto}</div>
            <div className="hidden text-sm text-slate-600 lg:block">{c.t}</div>
          </Link>
        ))}
      </div>
      {medio}
      <div className="grid gap-4 xl:grid-cols-2">
        <Seccion titulo="🔴 Plazo vencido" tareas={vencidas.slice(0, 15)} total={vencidas.length} href={`/tareas?plazo=vencidas&subtareas=si${q}`} />
        <Seccion titulo="🟠 Por vencer" tareas={porVencer} total={porVencer.length} href={`/tareas?plazo=por_vencer&subtareas=si${q}`} />
        <Seccion titulo="🆕 Recién ingresadas" tareas={nuevas.slice(0, 10)} total={nuevas.length} href={`/tareas?plazo=recientes&subtareas=si${q}`} />
        <Seccion titulo="👤 Mis tareas" tareas={mias.slice(0, 10)} total={mias.length} href={`/tareas?responsable=yo&subtareas=si${q}`} />
      </div>
    </>
  );
}

function Seccion({ titulo, tareas, total, href }: { titulo: string; tareas: Awaited<ReturnType<typeof listarTareas>>; total: number; href: string }) {
  return (
    <section className="tarjeta overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h2 className="font-semibold">{titulo} <span className="text-slate-400">({total})</span></h2>
        <Link href={href} className="enlace text-sm">Ver todas</Link>
      </div>
      <ListaTareas tareas={tareas} vacio="Nada por aquí 🎉" />
    </section>
  );
}


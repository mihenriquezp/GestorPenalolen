import Link from "next/link";
import { Encabezado } from "@/components/Encabezado";
import { ListaTareas } from "@/components/ListaTareas";
import { requerirUsuario } from "@/lib/auth";
import { DIAS_ALERTA } from "@/lib/constantes";
import { contarTareas, listarTareas } from "@/lib/tareas";

export const dynamic = "force-dynamic";

export default async function Panel() {
  const u = await requerirUsuario();
  const [pendientes, vencidas, porVencer, nuevas, mias] = await Promise.all([
    contarTareas({ estado: "pendiente", subtareas: "si" }),
    listarTareas({ plazo: "vencidas", orden: "plazo", subtareas: "si" }),
    listarTareas({ plazo: "por_vencer", orden: "plazo", subtareas: "si" }),
    listarTareas({ plazo: "recientes", orden: "ingreso", subtareas: "si" }),
    listarTareas({ responsable: "yo", orden: "plazo", subtareas: "si" }, u.id, 30),
  ]);

  const cifras = [
    { n: pendientes, t: "Pendientes en total", c: "text-slate-900", href: "/tareas?estado=pendiente&subtareas=si", ancho: true },
    { n: vencidas.length, t: "Vencidas", c: "text-rose-600", href: "/tareas?plazo=vencidas&subtareas=si" },
    { n: porVencer.length, t: `Vencen en ≤ ${DIAS_ALERTA} días`, c: "text-amber-600", href: "/tareas?plazo=por_vencer&subtareas=si" },
    { n: nuevas.length, t: "Recién ingresadas", c: "text-sky-600", href: "/tareas?plazo=recientes&subtareas=si" },
    { n: mias.length, t: "Mis tareas abiertas", c: "text-marca-700", href: "/tareas?responsable=yo&subtareas=si" },
  ];

  return (
    <>
      <Encabezado titulo={`Hola, ${u.nombre.split(" ")[0]}`} bajada="Lo más urgente primero.">
        <Link href="/tareas/nueva" className="btn-primario" data-tour="nueva-tarea">+ Nueva tarea</Link>
      </Encabezado>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5" data-tour="cifras">
        {cifras.map((c) => (
          <Link key={c.t} href={c.href} className={`tarjeta p-4 hover:ring-2 hover:ring-marca-100 ${c.ancho ? "col-span-2 lg:col-span-1" : ""}`}>
            <div className={`text-3xl font-bold ${c.c}`}>{c.n}</div>
            <div className="text-sm text-slate-600">{c.t}</div>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Seccion titulo="🔴 Plazo vencido" tareas={vencidas.slice(0, 15)} total={vencidas.length} href="/tareas?plazo=vencidas&subtareas=si" />
        <Seccion titulo="🟠 Por vencer" tareas={porVencer} total={porVencer.length} href="/tareas?plazo=por_vencer&subtareas=si" />
        <Seccion titulo="🆕 Recién ingresadas" tareas={nuevas.slice(0, 10)} total={nuevas.length} href="/tareas?plazo=recientes&subtareas=si" />
        <Seccion titulo="👤 Mis tareas" tareas={mias.slice(0, 10)} total={mias.length} href="/tareas?responsable=yo&subtareas=si" />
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

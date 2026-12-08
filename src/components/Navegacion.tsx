"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ENLACES = [
  { href: "/", texto: "Panel", icono: "◉" },
  { href: "/tareas", texto: "Tareas", icono: "☰" },
  { href: "/macrosectores", texto: "Macrosectores", icono: "⌂" },
  { href: "/calendario", texto: "Calendario", icono: "▦" },
  { href: "/mapa", texto: "Mapa", icono: "⌖" },
  { href: "/kpis", texto: "Indicadores", icono: "▲" },
  { href: "/contrapartes", texto: "Contrapartes", icono: "☏" },
  { href: "/mesa-seguridad", texto: "Mesa de seguridad", icono: "⛨" },
];

const ADMIN = [
  { href: "/admin/usuarios", texto: "Usuarios", icono: "👥" },
  { href: "/admin/macrosectores", texto: "Macrosectores y mapa", icono: "🗺" },
  { href: "/admin/importar", texto: "Importar Excel", icono: "⇪" },
];

export function Navegacion({ esAdmin }: { esAdmin: boolean }) {
  const ruta = usePathname();
  const activo = (h: string) => (h === "/" ? ruta === "/" : ruta.startsWith(h));
  const clase = (h: string) =>
    `flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      activo(h) ? "bg-white/15 text-white" : "text-marca-100 hover:bg-white/10 hover:text-white"
    }`;
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {ENLACES.map((e) => (
        <Link key={e.href} href={e.href} className={clase(e.href)} data-tour={`nav-${e.href}`}>
          <span className="w-4 text-center">{e.icono}</span>
          {e.texto}
        </Link>
      ))}
      {esAdmin && (
        <>
          <div className="hidden px-3 pt-4 pb-1 text-[11px] font-semibold uppercase tracking-wider text-marca-100/70 lg:block">
            Administración
          </div>
          {ADMIN.map((e) => (
            <Link key={e.href} href={e.href} className={clase(e.href)} data-tour={`nav-${e.href}`}>
              <span className="w-4 text-center">{e.icono}</span>
              {e.texto}
            </Link>
          ))}
        </>
      )}
    </nav>
  );
}

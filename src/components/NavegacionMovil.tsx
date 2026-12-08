"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { accionLogout } from "@/app/acciones/auth";
import { BotonInstalar, BotonVerTour } from "@/components/tour/Tour";

/**
 * Navegación del celular (pantallas angostas, menos de 1024 px):
 * - Barra superior con el logo y un botón ☰ que despliega el menú con lo demás.
 * - Barra fija abajo con las vistas principales (Macrosectores va en el menú ☰).
 * Respeta la zona segura del iPhone (muesca y barra de inicio) cuando se abre como app.
 * En escritorio no se muestra: ahí sigue el menú lateral.
 */

const PRINCIPALES = [
  { href: "/", texto: "Panel", icono: "◉" },
  { href: "/tareas", texto: "Tareas", icono: "☰" },
  { href: "/tareas/nueva", texto: "Nueva", icono: "+", destacado: true },
  { href: "/kpis", texto: "Indicadores", icono: "▲" },
  { href: "/calendario", texto: "Calendario", icono: "▦" },
];

const OTRAS = [
  { href: "/mapa", texto: "Mapa", icono: "⌖" },
  { href: "/macrosectores", texto: "Macrosectores", icono: "⌂" },
  { href: "/contrapartes", texto: "Contrapartes", icono: "☏" },
  { href: "/mesa-seguridad", texto: "Mesa de seguridad", icono: "⛨" },
];

const ADMIN = [
  { href: "/admin/usuarios", texto: "Usuarios", icono: "👥" },
  { href: "/admin/macrosectores", texto: "Macrosectores y mapa", icono: "🗺" },
  { href: "/admin/importar", texto: "Importar Excel", icono: "⇪" },
];

function usarActivo() {
  const ruta = usePathname();
  return (h: string) => {
    if (h === "/") return ruta === "/";
    if (h === "/tareas") return ruta.startsWith("/tareas") && !ruta.startsWith("/tareas/nueva");
    return ruta.startsWith(h);
  };
}

export function BarraSuperiorMovil({ nombre, rol, esAdmin }: { nombre: string; rol: string; esAdmin: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname();
  const activo = usarActivo();

  // Al cambiar de página, el menú se cierra.
  useEffect(() => setAbierto(false), [ruta]);

  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierto]);

  const enMenu = OTRAS.some((e) => activo(e.href)) || ADMIN.some((e) => activo(e.href));
  const clase = (h: string) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition ${
      activo(h) ? "bg-marca-50 text-marca-700" : "text-slate-700 active:bg-slate-100"
    }`;

  return (
    <>
      <header className="sticky top-0 z-[1050] bg-marca-900 pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="flex items-center justify-between gap-3 py-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))]">
          <Link href="/" className="flex items-center gap-2.5 text-white">
            <span className="block shrink-0 rounded-md bg-white px-1.5 py-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-penalolen.png" alt="Municipalidad de Peñalolén" className="h-7 w-auto" />
            </span>
            <span className="text-sm font-bold leading-tight">Gestor Territorial</span>
          </Link>
          <button
            type="button"
            data-tour="menu-movil"
            onClick={() => setAbierto((a) => !a)}
            aria-expanded={abierto}
            aria-controls="menu-movil"
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            className={`relative flex h-10 w-10 items-center justify-center rounded-lg text-2xl leading-none text-white transition ${
              abierto ? "bg-white/20" : "active:bg-white/15"
            }`}
          >
            {abierto ? "×" : "☰"}
            {enMenu && !abierto && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-acento-500" />}
          </button>
        </div>
      </header>

      {abierto && (
        <div className="fixed inset-0 z-[1060] lg:hidden" role="dialog" aria-modal="true" aria-label="Menú">
          <button type="button" aria-label="Cerrar menú" className="absolute inset-0 bg-slate-900/40" onClick={() => setAbierto(false)} />
          <div
            id="menu-movil"
            className="absolute right-[max(0.5rem,env(safe-area-inset-right))] top-[calc(env(safe-area-inset-top)+3.75rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-4.5rem)] w-64 overflow-y-auto rounded-xl border-t-4 border-acento-500 bg-white p-2 shadow-2xl"
            onClick={(e) => {
              // Cualquier opción elegida cierra el menú.
              if ((e.target as HTMLElement).closest("a,button")) setAbierto(false);
            }}
          >
            <div className="border-b border-slate-100 px-3 pb-2 pt-1">
              <div className="text-sm font-semibold text-slate-900">{nombre}</div>
              <div className="text-xs capitalize text-slate-500">{rol}</div>
            </div>
            <nav className="mt-1 flex flex-col">
              {OTRAS.map((e) => (
                <Link key={e.href} href={e.href} className={clase(e.href)}>
                  <span className="w-5 text-center">{e.icono}</span>
                  {e.texto}
                </Link>
              ))}
              {esAdmin && (
                <>
                  <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Administración</div>
                  {ADMIN.map((e) => (
                    <Link key={e.href} href={e.href} className={clase(e.href)}>
                      <span className="w-5 text-center">{e.icono}</span>
                      {e.texto}
                    </Link>
                  ))}
                </>
              )}
            </nav>
            <div className="mt-2 flex flex-col border-t border-slate-100 pt-2">
              <BotonVerTour className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-slate-700 active:bg-slate-100 [&>span]:w-5" />
              <BotonInstalar className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-slate-700 active:bg-slate-100 [&>span]:w-5" />
              <form action={accionLogout}>
                <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-rose-700 active:bg-rose-50">
                  <span className="w-5 text-center">⏻</span>
                  Cerrar sesión
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function BarraInferiorMovil() {
  const activo = usarActivo();
  return (
    <nav
      aria-label="Vistas principales"
      className="fixed inset-x-0 bottom-0 z-[1050] border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-2px_10px_rgba(15,23,42,0.06)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex max-w-xl items-stretch justify-around">
        {PRINCIPALES.map((e) =>
          e.destacado ? (
            <Link
              key={e.href}
              href={e.href}
              aria-label="Nueva tarea"
              className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium text-slate-500"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full text-2xl leading-none text-white shadow ${
                  activo(e.href) ? "bg-[#e67700] ring-2 ring-orange-200" : "bg-acento-500"
                }`}
              >
                {e.icono}
              </span>
              {e.texto}
            </Link>
          ) : (
            <Link
              key={e.href}
              href={e.href}
              data-tour={`nav-${e.href}`}
              aria-current={activo(e.href) ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 pb-1.5 pt-2 text-[11px] font-medium transition ${
                activo(e.href) ? "text-marca-700" : "text-slate-500"
              }`}
            >
              {activo(e.href) && <span className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-acento-500" />}
              <span className="text-xl leading-none">{e.icono}</span>
              {e.texto}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}

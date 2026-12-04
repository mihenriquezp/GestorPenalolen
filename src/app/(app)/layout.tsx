import Link from "next/link";
import { accionLogout } from "@/app/acciones/auth";
import { Navegacion } from "@/components/Navegacion";
import { ProveedorModalTarea } from "@/components/tarea/ModalTarea";
import { BotonInstalar, BotonVerTour, ProveedorTour } from "@/components/tour/Tour";
import { requerirUsuario } from "@/lib/auth";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario();
  const esAdmin = u.rol === "administrador";
  return (
    <ProveedorTour esAdmin={esAdmin} ofrecer={u.tour == null}>
      <div className="lg:flex">
        <aside className="border-t-4 border-acento-500 bg-marca-900 px-3 py-3 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-52 lg:shrink-0 lg:flex-col lg:py-5">
          <Link href="/" className="mb-3 flex items-center gap-3 px-2 text-white lg:mb-5 lg:flex-col lg:items-stretch lg:gap-2">
            <span className="block shrink-0 rounded-lg bg-white px-2 py-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-penalolen.png" alt="Municipalidad de Peñalolén" className="h-9 w-auto lg:mx-auto lg:h-auto lg:w-full" />
            </span>
            <span className="block text-sm font-bold leading-tight lg:px-1">Gestor Territorial</span>
          </Link>
          <Navegacion esAdmin={esAdmin} />
          <BotonVerTour className="mt-1 hidden w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-medium text-marca-100 transition hover:bg-white/10 hover:text-white lg:mt-4 lg:flex" />
          <BotonInstalar className="hidden w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm font-medium text-marca-100 transition hover:bg-white/10 hover:text-white lg:flex" />
          <form action={accionLogout} className="mt-2 flex items-center justify-between px-3 text-xs text-marca-100 lg:hidden">
            <span>{u.nombre}</span>
            <span className="flex items-center gap-3">
              <BotonInstalar className="flex items-center gap-1 underline" />
            <BotonVerTour className="flex items-center gap-1 underline" />
              <button className="underline">Cerrar sesión</button>
            </span>
          </form>
          <div className="mt-auto hidden border-t border-white/10 px-3 pt-4 text-sm text-marca-100 lg:block">
            <div className="font-medium text-white">{u.nombre}</div>
            <div className="text-xs capitalize">{u.rol}</div>
            <form action={accionLogout}>
              <button className="mt-2 text-xs underline hover:text-white">Cerrar sesión</button>
            </form>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-3 lg:p-4">
          <ProveedorModalTarea>{children}</ProveedorModalTarea>
        </main>
      </div>
    </ProveedorTour>
  );
}

import Link from "next/link";
import { accionLogout } from "@/app/acciones/auth";
import { Navegacion } from "@/components/Navegacion";
import { requerirUsuario } from "@/lib/auth";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await requerirUsuario();
  return (
    <div className="lg:flex">
      <aside className="bg-marca-900 px-3 py-3 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:py-5">
        <Link href="/" className="mb-3 flex items-center gap-2 px-3 text-white lg:mb-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 font-bold">✓</span>
          <span className="leading-tight">
            <span className="block text-sm font-bold">Gestor Territorial</span>
            <span className="block text-xs text-marca-100">Peñalolén</span>
          </span>
        </Link>
        <Navegacion esAdmin={u.rol === "administrador"} />
        <form action={accionLogout} className="mt-2 flex items-center justify-between px-3 text-xs text-marca-100 lg:hidden">
          <span>{u.nombre}</span>
          <button className="underline">Cerrar sesión</button>
        </form>
        <div className="mt-auto hidden border-t border-white/10 px-3 pt-4 text-sm text-marca-100 lg:block">
          <div className="font-medium text-white">{u.nombre}</div>
          <div className="text-xs capitalize">{u.rol}</div>
          <form action={accionLogout}>
            <button className="mt-2 text-xs underline hover:text-white">Cerrar sesión</button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 lg:p-8">{children}</main>
    </div>
  );
}

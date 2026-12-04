import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usuarios } from "@/db/schema";
import { tokenVigente } from "@/lib/tokens";
import FormClave from "./FormClave";

export const dynamic = "force-dynamic";

export default async function Verificar({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const t = token ? await tokenVigente(token) : null;
  if (!t)
    return (
      <div className="space-y-4 text-center">
        <p className="text-slate-700">Este enlace venció o ya fue usado.</p>
        <Link href="/recuperar" className="enlace">Pedir un enlace nuevo</Link>
      </div>
    );
  const [u] = await db.select({ nombre: usuarios.nombre }).from(usuarios).where(eq(usuarios.id, t.usuarioId));
  return <FormClave token={token} nombre={u?.nombre ?? ""} email={t.email} />;
}

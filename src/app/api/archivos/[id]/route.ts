import { eq } from "drizzle-orm";
import { db } from "@/db";
import { adjuntos } from "@/db/schema";
import { usuarioActual } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual();
  if (!u) return new Response("No autorizado", { status: 401 });
  const [a] = await db.select().from(adjuntos).where(eq(adjuntos.id, Number((await params).id)));
  if (!a) return new Response("No encontrado", { status: 404 });
  let cuerpo: BodyInit;
  if (a.blobUrl) {
    const r = await fetch(a.blobUrl);
    if (!r.ok || !r.body) return new Response("No se pudo obtener el archivo", { status: 502 });
    cuerpo = r.body;
  } else if (a.datos) {
    cuerpo = new Uint8Array(a.datos);
  } else {
    return new Response("Archivo vacío", { status: 404 });
  }
  return new Response(cuerpo, {
    headers: {
      "Content-Type": a.tipoMime || "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(a.nombre)}`,
      "Cache-Control": "private, no-store",
    },
  });
}

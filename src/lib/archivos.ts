import "server-only";
import { put, del } from "@vercel/blob";

export const TAMANO_MAXIMO = 4 * 1024 * 1024; // límite de Vercel por solicitud (~4,5 MB)

/** Guarda un archivo en Vercel Blob si está configurado; si no, devuelve los bytes para guardarlos en la base. */
export async function guardarArchivo(archivo: File): Promise<{ blobUrl: string | null; datos: Buffer | null }> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const r = await put(`adjuntos/${archivo.name}`, archivo, {
      access: "public",
      addRandomSuffix: true,
      contentType: archivo.type || undefined,
    });
    return { blobUrl: r.url, datos: null };
  }
  return { blobUrl: null, datos: Buffer.from(await archivo.arrayBuffer()) };
}

export async function borrarArchivo(blobUrl: string | null) {
  if (blobUrl && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      await del(blobUrl);
    } catch (e) {
      console.error("No se pudo borrar el archivo de Blob", e);
    }
  }
}

/** Decodifica encabezados MIME del tipo =?utf-8?B?...?= o =?iso-8859-1?Q?...?= */
function decodificarPalabras(s: string): string {
  return s.replace(/=\?([^?]+)\?([bBqQ])\?([^?]*)\?=/g, (_, charset: string, enc: string, texto: string) => {
    try {
      const bytes =
        enc.toUpperCase() === "B"
          ? Buffer.from(texto, "base64")
          : Buffer.from(
              texto.replace(/_/g, " ").replace(/=([0-9A-Fa-f]{2})/g, (_m: string, h: string) => String.fromCharCode(parseInt(h, 16))),
              "latin1",
            );
      return new TextDecoder(charset.toLowerCase()).decode(bytes);
    } catch {
      return texto;
    }
  }).replace(/\?=\s+=\?/g, "?==?");
}

/** Lee asunto, remitente y fecha de un archivo .eml. */
export function leerEncabezadosEml(contenido: Buffer) {
  const texto = contenido.subarray(0, 64 * 1024).toString("latin1");
  const fin = texto.search(/\r?\n\r?\n/);
  const cabecera = (fin > 0 ? texto.slice(0, fin) : texto).replace(/\r?\n[ \t]+/g, " ");
  const campo = (n: string) => {
    const m = cabecera.match(new RegExp(`^${n}:\\s*(.*)$`, "im"));
    if (!m) return null;
    const crudo = Buffer.from(m[1], "latin1").toString("utf8");
    return decodificarPalabras(crudo).trim() || null;
  };
  const fechaTxt = campo("Date");
  const fecha = fechaTxt ? new Date(fechaTxt) : null;
  return {
    asunto: campo("Subject"),
    remitente: campo("From"),
    fecha: fecha && !isNaN(+fecha) ? fecha : null,
  };
}

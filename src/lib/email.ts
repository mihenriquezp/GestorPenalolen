import "server-only";
import { Resend } from "resend";
import { domainToASCII } from "node:url";

export function urlApp(): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/** Los servidores de correo esperan el dominio en punycode (peñalolen.cl → xn--pealolen-e3a.cl). */
function destinatarioAscii(email: string): string {
  const at = email.lastIndexOf("@");
  return email.slice(0, at + 1) + (domainToASCII(email.slice(at + 1)) || email.slice(at + 1));
}

/** Envía un correo. Devuelve true si se envió; false si Resend no está configurado o falló. */
export async function enviarCorreo(para: string, asunto: string, html: string): Promise<boolean> {
  const clave = process.env.RESEND_API_KEY;
  if (!clave) {
    console.info(`[correo no enviado: falta RESEND_API_KEY] Para ${para}: ${asunto}\n${html}`);
    return false;
  }
  try {
    const resend = new Resend(clave);
    const { error } = await resend.emails.send({
      from: process.env.EMAIL_FROM || "Gestor Peñalolén <onboarding@resend.dev>",
      to: destinatarioAscii(para),
      subject: asunto,
      html,
    });
    if (error) {
      console.error("Error de Resend:", error);
      return false;
    }
    return true;
  } catch (e) {
    console.error("No se pudo enviar el correo:", e);
    return false;
  }
}

export function plantillaEnlace(nombre: string, texto: string, enlace: string, boton: string) {
  return `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
  <h2 style="color:#0f3d6e;margin:0 0 12px">Gestor Territorial Peñalolén</h2>
  <p>Hola ${escaparHtml(nombre)},</p>
  <p>${texto}</p>
  <p style="margin:24px 0"><a href="${enlace}" style="background:#0f3d6e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${boton}</a></p>
  <p style="color:#666;font-size:13px">El enlace vence en 48 horas. Si no pediste esto, ignora este correo.</p>
</div>`;
}

export function escaparHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

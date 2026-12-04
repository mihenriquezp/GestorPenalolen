import { domainToASCII, domainToUnicode } from "node:url";

/** Normaliza un correo: minúsculas y dominio en su forma legible (p. ej. xn--pealolen-e3a.cl → peñalolen.cl). */
export function normalizarEmail(email: string): string {
  const limpio = email.trim().toLowerCase();
  const at = limpio.lastIndexOf("@");
  if (at < 1) return limpio;
  const local = limpio.slice(0, at);
  const dominio = domainToUnicode(limpio.slice(at + 1)) || limpio.slice(at + 1);
  return `${local}@${dominio}`;
}

export function dominiosPermitidos(): string[] {
  const crudo = process.env.ALLOWED_EMAIL_DOMAINS || "peñalolen.cl,penalolen.cl";
  return crudo
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
    .map((d) => domainToASCII(d) || d);
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** ¿El correo pertenece a un dominio permitido? Acepta la ñ escrita directamente o en punycode. */
export function dominioPermitido(email: string): boolean {
  const n = normalizarEmail(email);
  if (!emailValido(n)) return false;
  const dominio = domainToASCII(n.slice(n.lastIndexOf("@") + 1));
  return dominiosPermitidos().includes(dominio);
}

export function textoDominios(): string {
  return dominiosPermitidos()
    .map((d) => domainToUnicode(d) || d)
    .map((d) => "@" + d)
    .join(" o ");
}

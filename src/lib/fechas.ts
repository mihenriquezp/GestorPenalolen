import { DIAS_ALERTA, ESTADOS_CERRADOS, PLAZO_DEFECTO_DIAS } from "./constantes";

const ZONA = "America/Santiago";

/** Fecha de hoy en Chile, formato AAAA-MM-DD. */
export function hoy(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA }).format(new Date());
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diferenciaDias(desde: string, hasta: string): number {
  const a = Date.parse(desde + "T12:00:00Z");
  const b = Date.parse(hasta + "T12:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

export function plazoPorDefecto(fechaIngreso: string = hoy()): string {
  return sumarDias(fechaIngreso, PLAZO_DEFECTO_DIAS);
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export function formatoFecha(fecha: string | null | undefined): string {
  if (!fecha) return "—";
  const [a, m, d] = fecha.slice(0, 10).split("-");
  return `${Number(d)} ${MESES[Number(m) - 1]} ${a}`;
}

export function formatoFechaHora(fecha: Date | string | null | undefined): string {
  if (!fecha) return "—";
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: ZONA,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(fecha));
}

export type Semaforo = "vencida" | "por_vencer" | "en_plazo" | "sin_plazo" | "cerrada";

/** Estado del plazo de una tarea respecto de hoy. */
export function semaforo(t: { estado: string; fechaTermino: string | null }, hoyStr = hoy()): Semaforo {
  if ((ESTADOS_CERRADOS as string[]).includes(t.estado)) return "cerrada";
  if (!t.fechaTermino) return "sin_plazo";
  const restantes = diferenciaDias(hoyStr, t.fechaTermino);
  if (restantes < 0) return "vencida";
  if (restantes <= DIAS_ALERTA) return "por_vencer";
  return "en_plazo";
}

export function textoPlazo(t: { estado: string; fechaTermino: string | null; fechaCierre?: string | null }, hoyStr = hoy()): string {
  if ((ESTADOS_CERRADOS as string[]).includes(t.estado)) {
    if (t.estado === "descartado") return "Descartada";
    if (!t.fechaTermino || !t.fechaCierre) return "Cerrada";
    const d = diferenciaDias(t.fechaTermino, t.fechaCierre);
    return d <= 0 ? "Cerrada a tiempo" : `Cerrada ${d} día${d === 1 ? "" : "s"} tarde`;
  }
  if (!t.fechaTermino) return "Sin plazo";
  const r = diferenciaDias(hoyStr, t.fechaTermino);
  if (r < 0) return `Vencida hace ${-r} día${r === -1 ? "" : "s"}`;
  if (r === 0) return "Vence hoy";
  if (r === 1) return "Vence mañana";
  return `Quedan ${r} días`;
}

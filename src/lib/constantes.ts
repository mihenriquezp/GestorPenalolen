import type { EstadoTarea, Importancia } from "@/db/schema";

export const ESTADOS: { valor: EstadoTarea; etiqueta: string; color: string; cerrado: boolean }[] = [
  { valor: "nuevo", etiqueta: "Nuevo", color: "bg-sky-100 text-sky-800 ring-sky-300", cerrado: false },
  { valor: "no_iniciado", etiqueta: "No iniciado", color: "bg-slate-100 text-slate-700 ring-slate-300", cerrado: false },
  { valor: "en_gestion_interna", etiqueta: "En gestión interna", color: "bg-indigo-100 text-indigo-800 ring-indigo-300", cerrado: false },
  { valor: "espera_contraparte", etiqueta: "Espera contraparte", color: "bg-amber-100 text-amber-800 ring-amber-300", cerrado: false },
  { valor: "resuelto", etiqueta: "Resuelto", color: "bg-emerald-100 text-emerald-800 ring-emerald-300", cerrado: true },
  { valor: "fallido", etiqueta: "Fallido", color: "bg-rose-100 text-rose-800 ring-rose-300", cerrado: true },
  { valor: "anulado", etiqueta: "Anulado", color: "bg-zinc-100 text-zinc-500 ring-zinc-300", cerrado: true },
];

export const ESTADOS_ABIERTOS: EstadoTarea[] = ESTADOS.filter((e) => !e.cerrado).map((e) => e.valor);
export const ESTADOS_CERRADOS: EstadoTarea[] = ESTADOS.filter((e) => e.cerrado).map((e) => e.valor);

export function infoEstado(valor: string) {
  return ESTADOS.find((e) => e.valor === valor) ?? ESTADOS[0];
}

export const IMPORTANCIAS: { valor: Importancia; etiqueta: string; color: string; peso: number }[] = [
  { valor: "alta", etiqueta: "Alta", color: "bg-rose-600 text-white", peso: 3 },
  { valor: "media", etiqueta: "Media", color: "bg-amber-400 text-amber-950", peso: 2 },
  { valor: "baja", etiqueta: "Baja", color: "bg-slate-300 text-slate-800", peso: 1 },
];

export function infoImportancia(valor: string) {
  return IMPORTANCIAS.find((i) => i.valor === valor) ?? IMPORTANCIAS[1];
}

/** Plazo por defecto en días cuando el responsable no define fecha de término. */
export const PLAZO_DEFECTO_DIAS = 15;
/** Una tarea "vence pronto" si le quedan esta cantidad de días o menos. */
export const DIAS_ALERTA = 3;
/** Una tarea se considera recién ingresada durante estos días. */
export const DIAS_NUEVA = 3;

export const BARRIOS_INICIALES = [
  { codigo: "LH", nombre: "Lo Hermida", alias: ["LO HERMIDA"], color: "#2563eb" },
  { codigo: "SL", nombre: "San Luis", alias: ["SAN LUIS"], color: "#16a34a" },
  { codigo: "LF", nombre: "La Faena", alias: ["LA FAENA", "FAENA"], color: "#ea580c" },
  { codigo: "PA", nombre: "Peñalolén Alto", alias: ["PEÑALOLEN ALTO", "PEÑALOLÉN ALTO"], color: "#9333ea" },
  { codigo: "PN", nombre: "Peñalolén Norte", alias: ["PEÑALOLEN NORTE", "PEÑALOLÉN NORTE"], color: "#db2777" },
];

export const TIPOS_INICIALES = [
  { nombre: "GESCOM", color: "#2563eb" },
  { nombre: "Mesa de seguridad", color: "#dc2626" },
  { nombre: "DIDECO", color: "#059669" },
];

/** Centro aproximado de Peñalolén para los mapas. */
export const CENTRO_MAPA: [number, number] = [-33.4806, -70.5426];

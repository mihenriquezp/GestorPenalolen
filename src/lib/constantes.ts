import type { EstadoTarea, Importancia } from "@/db/schema";

export const ESTADOS: { valor: EstadoTarea; etiqueta: string; color: string; cerrado: boolean }[] = [
  { valor: "pendiente", etiqueta: "Pendiente", color: "bg-amber-100 text-amber-800 ring-amber-300", cerrado: false },
  { valor: "resuelto", etiqueta: "Resuelto", color: "bg-emerald-100 text-emerald-800 ring-emerald-300", cerrado: true },
  { valor: "fallido", etiqueta: "Fallido", color: "bg-rose-100 text-rose-800 ring-rose-300", cerrado: true },
  { valor: "descartado", etiqueta: "Descartado", color: "bg-zinc-100 text-zinc-500 ring-zinc-300", cerrado: true },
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
/** Una tarea pendiente se marca «Nueva» (insignia, no estado) durante estos días desde su ingreso. */
export const DIAS_NUEVA = 3;

/**
 * Macrosectores: la gran categoría de las tareas (mezcla lugar y tipo de tarea).
 * Los alias permiten reconocer las siglas del Excel (columna «Revisar» y «Sector» de la mesa).
 * PN se asume = Peñalolén Alto Norte (sin confirmar). PA (Peñalolén Alto) es ambiguo entre
 * Norte y Sur, por eso no se asigna a ninguno.
 */
export const MACROSECTORES = [
  { codigo: "SL", nombre: "San Luis", alias: ["SAN LUIS"], color: "#16a34a", orden: 1 },
  { codigo: "LH", nombre: "Lo Hermida", alias: ["LO HERMIDA"], color: "#2563eb", orden: 2 },
  { codigo: "LF", nombre: "La Faena", alias: ["LA FAENA", "FAENA"], color: "#ea580c", orden: 3 },
  { codigo: "PAN", nombre: "Peñalolén Alto Norte", alias: ["PN", "PEÑALOLEN NORTE", "PEÑALOLÉN NORTE", "PEÑALOLEN ALTO NORTE", "PAN"], color: "#db2777", orden: 4 },
  { codigo: "PNU", nombre: "Peñalolén Nuevo", alias: ["PEÑALOLEN NUEVO", "PEÑALOLÉN NUEVO"], color: "#0891b2", orden: 5 },
  { codigo: "PAS", nombre: "Peñalolén Alto Sur", alias: ["PEÑALOLEN ALTO SUR", "PAS"], color: "#9333ea", orden: 6 },
  { codigo: "PHLH", nombre: "Plan Habitar Lo Hermida", alias: ["PLAN HABITAR", "PLAN HABITAR LO HERMIDA", "PHLH"], color: "#0d9488", orden: 7 },
  { codigo: "ADM", nombre: "Administrativo", alias: ["ADMINISTRATIVO", "ADMINISTRATIVA"], color: "#64748b", orden: 8 },
  { codigo: "POL", nombre: "Político", alias: ["POLITICO", "POLÍTICO", "POLITICA", "POLÍTICA"], color: "#b45309", orden: 9 },
];

/** Siglas antiguas que ya no corresponden a un macrosector: el Excel las ignora (no son contrapartes). */
export const SIGLAS_SIN_MACROSECTOR = ["PA", "PEÑALOLEN ALTO", "PEÑALOLÉN ALTO"];

export const TIPOS_INICIALES = [
  { nombre: "GESCOM", color: "#2563eb" },
  { nombre: "Mesa de seguridad", color: "#dc2626" },
  { nombre: "DIDECO", color: "#059669" },
];

/** Centro aproximado de Peñalolén para los mapas. */
export const CENTRO_MAPA: [number, number] = [-33.4806, -70.5426];

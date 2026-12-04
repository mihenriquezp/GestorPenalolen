import Link from "next/link";

/**
 * Botón de cerrar: X roja, siempre en la esquina superior IZQUIERDA.
 * La esquina derecha queda para la acción principal (p. ej. «Crear tarea»), así no se confunden.
 */
const CLASE =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-xl font-bold leading-none text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-600 hover:text-white";

export function BotonCerrar({ href, onClick, etiqueta = "Cerrar" }: { href?: string; onClick?: () => void; etiqueta?: string }) {
  if (href)
    return (
      <Link href={href} className={CLASE} aria-label={etiqueta} title={etiqueta}>
        ×
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={CLASE} aria-label={etiqueta} title={etiqueta}>
      ×
    </button>
  );
}

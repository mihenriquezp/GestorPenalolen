"use client";

import { startTransition, type FormEvent } from "react";

/**
 * React 19 limpia el formulario después de cada acción. Con este envío manual
 * los datos se mantienen si hay un error de validación.
 */
export function useEnvio(accion: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => accion(fd));
  };
}

export function Mensaje({ estado }: { estado?: { error?: string; ok?: string } }) {
  if (!estado) return null;
  if (estado.error)
    return <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">{estado.error}</p>;
  if (estado.ok)
    return <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 ring-1 ring-emerald-200">{estado.ok}</p>;
  return null;
}

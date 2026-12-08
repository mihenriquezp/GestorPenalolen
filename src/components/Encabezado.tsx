export function Encabezado({ titulo, bajada, children }: { titulo: React.ReactNode; bajada?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{titulo}</h1>
        {bajada && <p className="mt-0.5 text-sm text-slate-500">{bajada}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

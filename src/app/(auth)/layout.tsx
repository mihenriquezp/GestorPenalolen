export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-marca-900 via-marca-700 to-marca-500 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-2xl">✓</div>
          <h1 className="text-2xl font-bold">Gestor Territorial</h1>
          <p className="text-marca-100">Municipalidad de Peñalolén</p>
        </div>
        <div className="tarjeta p-6">{children}</div>
      </div>
    </main>
  );
}

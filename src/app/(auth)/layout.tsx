export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-marca-900 via-marca-700 to-marca-500 p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <div className="mx-auto mb-4 w-56 rounded-2xl bg-white px-5 py-4 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-penalolen.png" alt="Municipalidad de Peñalolén" className="h-auto w-full" />
          </div>
          <h1 className="text-2xl font-bold">Gestor Territorial</h1>
          <p className="text-marca-100">Seguimiento de tareas del equipo territorial</p>
        </div>
        <div className="tarjeta p-6">{children}</div>
      </div>
    </main>
  );
}

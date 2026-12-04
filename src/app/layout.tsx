import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestor Territorial Peñalolén",
  description: "Seguimiento de tareas del equipo de gestión territorial",
  applicationName: "Gestor",
  // Nombre y aspecto al agregarla a la pantalla de inicio del iPhone.
  appleWebApp: { capable: true, title: "Gestor", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#222858",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CL">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

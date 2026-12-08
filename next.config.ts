import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Vercel acepta hasta ~4,5 MB por solicitud; dejamos margen para adjuntos e importación.
    serverActions: { bodySizeLimit: "4mb" },
  },
  serverExternalPackages: ["exceljs"],
  // «Barrios» pasó a llamarse «Macrosectores»: los enlaces antiguos siguen funcionando.
  async redirects() {
    return [
      { source: "/barrios", destination: "/macrosectores", permanent: true },
      { source: "/barrios/:codigo", destination: "/macrosectores/:codigo", permanent: true },
      { source: "/admin/barrios", destination: "/admin/macrosectores", permanent: true },
    ];
  },
};

export default nextConfig;

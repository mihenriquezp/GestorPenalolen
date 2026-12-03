import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Vercel acepta hasta ~4,5 MB por solicitud; dejamos margen para adjuntos e importación.
    serverActions: { bodySizeLimit: "4mb" },
  },
  serverExternalPackages: ["exceljs"],
};

export default nextConfig;

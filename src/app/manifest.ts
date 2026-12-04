import type { MetadataRoute } from "next";

/** Permite agregar el Gestor a la pantalla de inicio del celular y abrirlo como app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gestor Territorial Peñalolén",
    short_name: "Gestor",
    description: "Seguimiento de tareas del equipo de gestión territorial",
    lang: "es-CL",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#222858",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

"use client";

import { useActionState } from "react";
import { subirGeojson } from "@/app/acciones/admin";
import { Mensaje } from "@/components/Mensaje";

export function FormGeojson() {
  const [estado, accion, pendiente] = useActionState(subirGeojson, undefined);
  return (
    <form action={accion} className="tarjeta space-y-3 p-4">
      <h2 className="font-semibold">Cargar polígonos (GeoJSON)</h2>
      <p className="text-sm text-slate-600">
        Sube un archivo <strong>.geojson</strong> con un polígono por macrosector. Cada polígono se asocia al macrosector cuyo código, nombre o alias coincida con el
        nombre del polígono. Si tu archivo es .shp o .kml, conviértelo antes en <a className="enlace" href="https://mapshaper.org" target="_blank" rel="noreferrer">mapshaper.org</a> (Export → GeoJSON).
      </p>
      <input type="file" name="archivo" accept=".geojson,.json,application/geo+json,application/json" required className="block w-full text-sm" />
      <input name="campo" className="campo" placeholder="Nombre del campo con el nombre del macrosector (opcional; se detecta solo)" />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="crear" /> Crear macrosectores nuevos para polígonos que no coincidan</label>
      <Mensaje estado={estado} />
      <button className="btn-primario" disabled={pendiente}>{pendiente ? "Cargando…" : "Cargar"}</button>
    </form>
  );
}

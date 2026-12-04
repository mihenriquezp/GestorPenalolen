"use client";

import "leaflet/dist/leaflet.css";
import { useState } from "react";
import { CircleMarker, GeoJSON, MapContainer, TileLayer, useMapEvents } from "react-leaflet";
import { CENTRO_MAPA } from "@/lib/constantes";

type BarrioGeo = { codigo: string; nombre: string; color: string; geometria: unknown };

function Clic({ onClic }: { onClic: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onClic(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function SelectorUbicacion({
  lat: lat0,
  lng: lng0,
  barrios,
}: {
  lat: number | null;
  lng: number | null;
  barrios: BarrioGeo[];
}) {
  const [punto, setPunto] = useState<[number, number] | null>(lat0 != null && lng0 != null ? [lat0, lng0] : null);
  return (
    <div>
      <input type="hidden" name="lat" value={punto?.[0] ?? ""} />
      <input type="hidden" name="lng" value={punto?.[1] ?? ""} />
      <div className="h-64 overflow-hidden rounded-lg border border-slate-300">
        <MapContainer center={punto ?? CENTRO_MAPA} zoom={punto ? 16 : 13} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {barrios
            .filter((b) => b.geometria)
            .map((b) => (
              <GeoJSON
                key={b.codigo}
                data={b.geometria as never}
                style={{ color: b.color, weight: 1.5, fillOpacity: 0.08 }}
                eventHandlers={{}}
                interactive={false}
              />
            ))}
          <Clic onClic={(la, ln) => setPunto([la, ln])} />
          {punto && <CircleMarker center={punto} radius={9} pathOptions={{ color: "#0f3d6e", fillColor: "#1f6fb8", fillOpacity: 0.9 }} />}
        </MapContainer>
      </div>
      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
        <span>{punto ? `Punto: ${punto[0].toFixed(5)}, ${punto[1].toFixed(5)}` : "Haz clic en el mapa para marcar el punto exacto (opcional)."}</span>
        {punto && (
          <button type="button" className="enlace" onClick={() => setPunto(null)}>Quitar punto</button>
        )}
      </div>
    </div>
  );
}

"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import { CENTRO_MAPA } from "@/lib/constantes";
import { EnlaceTarea } from "../tarea/ModalTarea";

export type PuntoMapa = {
  id: number;
  titulo: string;
  lat: number;
  lng: number;
  color: string;
  detalle: string;
};

export type BarrioMapa = {
  codigo: string;
  nombre: string;
  color: string;
  geometria: unknown;
  resumen?: string;
  relleno?: number; // 0..1 intensidad
};

export default function MapaTareas({
  puntos,
  barrios,
  alto = "h-[32rem]",
}: {
  puntos: PuntoMapa[];
  barrios: BarrioMapa[];
  alto?: string;
}) {
  return (
    <div className={`${alto} overflow-hidden rounded-xl border border-slate-200`}>
      <MapContainer center={CENTRO_MAPA} zoom={13} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {barrios
          .filter((b) => b.geometria)
          .map((b) => (
            <GeoJSON
              key={b.codigo + (b.relleno ?? "")}
              data={b.geometria as never}
              style={{ color: b.color, weight: 2, fillColor: b.color, fillOpacity: 0.06 + (b.relleno ?? 0) * 0.45 }}
            >
              <Tooltip sticky>
                <strong>{b.nombre}</strong>
                {b.resumen && <div>{b.resumen}</div>}
              </Tooltip>
            </GeoJSON>
          ))}
        {puntos.map((p) => (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={7}
            pathOptions={{ color: "#fff", weight: 1.5, fillColor: p.color, fillOpacity: 0.95 }}
          >
            <Popup>
              <EnlaceTarea id={p.id} className="font-semibold">{p.titulo}</EnlaceTarea>
              <div>{p.detalle}</div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}

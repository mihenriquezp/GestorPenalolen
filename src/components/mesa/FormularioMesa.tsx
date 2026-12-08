"use client";

import Link from "next/link";
import { useActionState } from "react";
import { guardarTemaMesa } from "@/app/acciones/mesa";
import { Mensaje } from "@/components/Mensaje";
import { useEnvio } from "@/components/useEnvio";
import type { TemaMesa } from "@/db/schema";
import { ESTADOS } from "@/lib/constantes";

export function FormularioMesa({ tema, barrios, hoy }: { tema?: TemaMesa; barrios: { id: number; nombre: string }[]; hoy: string }) {
  const [estado, accion, pendiente] = useActionState(guardarTemaMesa, undefined);
  const enviar = useEnvio(accion);
  return (
    <form onSubmit={enviar} className="tarjeta grid gap-4 p-4 md:grid-cols-2">
      {tema && <input type="hidden" name="id" value={tema.id} />}
      <div className="md:col-span-2">
        <label className="etiqueta-campo">Tema *</label>
        <input name="tema" required defaultValue={tema?.tema} className="campo" placeholder="Ej.: Taller mecánico en la vereda" />
      </div>
      <div>
        <label className="etiqueta-campo">Fecha de la mesa</label>
        <input type="date" name="fecha" defaultValue={tema ? (tema.fecha ?? "") : hoy} className="campo" />
      </div>
      <div>
        <label className="etiqueta-campo">Estado</label>
        <select name="estado" defaultValue={tema?.estado ?? "pendiente"} className="campo">
          {ESTADOS.map((e) => <option key={e.valor} value={e.valor}>{e.etiqueta}</option>)}
        </select>
      </div>
      <div>
        <label className="etiqueta-campo">Macrosector</label>
        <select name="barrioId" defaultValue={tema?.barrioId ?? ""} className="campo">
          <option value="">{tema?.sector ? `Sin macrosector (escrito: «${tema.sector}»)` : "Sin macrosector"}</option>
          {barrios.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
        </select>
      </div>
      <div>
        <label className="etiqueta-campo">Dirección</label>
        <input name="direccion" defaultValue={tema?.direccion ?? ""} className="campo" placeholder="Calle y número, o esquina" />
      </div>
      <div className="md:col-span-2">
        <label className="etiqueta-campo">Qué pasa / acción</label>
        <textarea name="accion" rows={3} defaultValue={tema?.accion ?? ""} className="campo" />
      </div>
      <div className="md:col-span-2">
        <label className="etiqueta-campo">Detalle</label>
        <textarea name="descripcion" rows={2} defaultValue={tema?.descripcion ?? ""} className="campo" />
      </div>
      <div className="md:col-span-2">
        <label className="etiqueta-campo">Seguimiento</label>
        <textarea name="seguimiento" rows={2} defaultValue={tema?.seguimiento ?? ""} className="campo" placeholder="Próximo paso, respuesta de otra institución, etc." />
      </div>
      <div className="md:col-span-2 space-y-3">
        <Mensaje estado={estado} />
        <div className="flex flex-wrap gap-2">
          <button className="btn-primario" disabled={pendiente}>{pendiente ? "Guardando…" : "Guardar"}</button>
          <Link href="/mesa-seguridad" className="btn-secundario">Cancelar</Link>
        </div>
      </div>
    </form>
  );
}

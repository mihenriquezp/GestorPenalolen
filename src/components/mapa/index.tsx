"use client";

import dynamic from "next/dynamic";

const Cargando = () => <div className="h-64 animate-pulse rounded-lg bg-slate-100" />;

export const SelectorUbicacion = dynamic(() => import("./SelectorUbicacion"), { ssr: false, loading: Cargando });
export const MapaTareas = dynamic(() => import("./MapaTareas"), { ssr: false, loading: Cargando });

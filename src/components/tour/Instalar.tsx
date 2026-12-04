"use client";

import { useEffect, useState } from "react";

export const CLAVE_INSTALAR_NUNCA = "instalar-no-mostrar";
export const CLAVE_INSTALAR_AHORA_NO = "instalar-ahora-no";

export type Plataforma = "ios" | "android" | "otra";

/** Evento que Chrome en Android entrega cuando la app se puede instalar con un toque. */
export type EventoInstalacion = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function detectarPlataforma(): Plataforma {
  if (typeof navigator === "undefined") return "otra";
  const ua = navigator.userAgent;
  // iPadOS se presenta como Mac, pero con pantalla táctil.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "otra";
}

/** true si la app ya se abrió desde la pantalla de inicio (no desde el navegador). */
export function abiertaComoApp(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** ¿Corresponde ofrecer automáticamente agregarla a la pantalla de inicio? */
export function debeOfrecerInstalar(): boolean {
  if (detectarPlataforma() === "otra" || abiertaComoApp()) return false;
  try {
    if (localStorage.getItem(CLAVE_INSTALAR_NUNCA) === "1") return false;
    if (sessionStorage.getItem(CLAVE_INSTALAR_AHORA_NO) === "1") return false;
  } catch {}
  return true;
}

function guardar(almacen: "local" | "session", clave: string) {
  try {
    (almacen === "local" ? localStorage : sessionStorage).setItem(clave, "1");
  } catch {}
}

/** Icono del botón Compartir de Safari (cuadrado con flecha hacia arriba). */
function IconoCompartir() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-px align-middle text-sky-600" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Compartir">
      <path d="M12 3v12" />
      <path d="m7 8 5-5 5 5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

function Pasos({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="mt-3 space-y-2 text-sm text-slate-700">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-marca-900 text-[11px] font-bold text-white">{i + 1}</span>
          <span>{t}</span>
        </li>
      ))}
    </ol>
  );
}

const PASOS_IOS = [
  <>Abre esta página en <b>Safari</b> (no funciona desde otras apps ni desde el navegador de WhatsApp o Gmail).</>,
  <>Toca el botón <b>Compartir</b> <IconoCompartir />. En iOS 26 está dentro del botón <b>«···»</b> de la barra inferior.</>,
  <>Desliza hacia abajo y toca <b>«Agregar a inicio»</b> (puede decir «Agregar a pantalla de inicio»; si no aparece, toca «Ver más»).</>,
  <>Deja activado <b>«Abrir como app web»</b>, si aparece, y toca <b>«Agregar»</b>.</>,
];

const PASOS_ANDROID = [
  <>Abre esta página en <b>Chrome</b>.</>,
  <>Toca el menú <b>⋮</b> (arriba a la derecha).</>,
  <>Toca <b>«Agregar a la pantalla principal»</b> o <b>«Instalar app»</b> y confirma.</>,
];

/**
 * Ventana que explica cómo dejar el Gestor como app en la pantalla de inicio del celular.
 * `automatica`: se abrió sola (muestra «No volver a mostrar»); si no, se abrió desde el menú.
 */
export function VentanaInstalar({
  automatica,
  eventoAndroid,
  onCerrar,
}: {
  automatica: boolean;
  eventoAndroid: EventoInstalacion | null;
  onCerrar: () => void;
}) {
  const [plataforma, setPlataforma] = useState<Plataforma>("otra");
  const [yaInstalada, setYaInstalada] = useState(false);
  useEffect(() => {
    setPlataforma(detectarPlataforma());
    setYaInstalada(abiertaComoApp());
  }, []);

  const cerrar = (modo: "ahora_no" | "nunca" | "simple") => {
    if (modo === "nunca") guardar("local", CLAVE_INSTALAR_NUNCA);
    if (modo === "ahora_no") guardar("session", CLAVE_INSTALAR_AHORA_NO);
    onCerrar();
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar(automatica ? "ahora_no" : "simple");
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-end justify-center bg-slate-900/40 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="instalar-titulo"
    >
      <div className="max-h-[calc(100dvh-24px)] w-full max-w-sm overflow-y-auto rounded-xl border-t-4 border-acento-500 bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/apple-icon.png" alt="" className="h-11 w-11 rounded-xl border border-slate-200" />
            <h2 id="instalar-titulo" className="text-base font-bold leading-snug text-slate-900">
              Lleva el Gestor en tu pantalla de inicio
            </h2>
          </div>
          <button
            type="button"
            onClick={() => cerrar(automatica ? "ahora_no" : "simple")}
            className="-mr-1 -mt-1 rounded px-1.5 text-lg leading-none text-slate-400 hover:text-slate-700"
            aria-label="Cerrar"
          >
            ×
          </button>
        </div>

        {yaInstalada ? (
          <p className="mt-3 text-sm text-slate-600">¡Ya la tienes! Estás usando el Gestor como app desde tu pantalla de inicio.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-600">Así la abres con un toque, a pantalla completa, como cualquier otra app. No ocupa espacio ni hay que descargar nada.</p>

            {plataforma !== "android" && (
              <section className="mt-3">
                {plataforma === "otra" && <h3 className="text-sm font-semibold text-slate-900">En iPhone o iPad</h3>}
                <Pasos items={PASOS_IOS} />
              </section>
            )}

            {plataforma !== "ios" && (
              <section className="mt-4">
                {plataforma === "otra" && <h3 className="text-sm font-semibold text-slate-900">En Android</h3>}
                {eventoAndroid ? (
                  <button
                    type="button"
                    className="btn-primario mt-2 w-full"
                    onClick={async () => {
                      await eventoAndroid.prompt();
                      await eventoAndroid.userChoice.catch(() => null);
                      cerrar("simple");
                    }}
                  >
                    Instalar ahora
                  </button>
                ) : (
                  <Pasos items={PASOS_ANDROID} />
                )}
              </section>
            )}

            {plataforma === "otra" && (
              <p className="mt-4 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-500">
                Estás en un computador: sigue estos pasos desde tu celular, entrando a esta misma dirección.
              </p>
            )}
          </>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button type="button" className="btn-primario" onClick={() => cerrar(automatica ? "ahora_no" : "simple")} autoFocus>
            Entendido
          </button>
          {automatica && (
            <button type="button" className="text-xs text-slate-500 underline hover:text-slate-700" onClick={() => cerrar("nunca")}>
              No volver a mostrar
            </button>
          )}
        </div>
        {automatica && (
          <p className="mt-2 text-center text-xs text-slate-400">Puedes volver a verlo con «Agregar a inicio» en el menú.</p>
        )}
      </div>
    </div>
  );
}

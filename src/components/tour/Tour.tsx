"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { guardarPreferenciaTour } from "@/app/acciones/tour";
import { debeOfrecerInstalar, type EventoInstalacion, VentanaInstalar } from "./Instalar";
import { PASOS_TOUR } from "./pasos";

const CLAVE_AHORA_NO = "tour-ahora-no";

const Contexto = createContext<{ iniciar: () => void; abrirInstalar: () => void } | null>(null);

/**
 * Tour guiado opcional.
 * - Si la persona aún no ha respondido (`ofrecer`), al entrar se le pregunta si quiere el tour.
 *   «Ahora no» lo oculta hasta su próxima sesión del navegador; «No volver a mostrar» lo guarda en su usuario.
 * - El botón «Ver tour» (BotonVerTour) lo inicia en cualquier momento.
 * - En iPhone/iPad y Android (si no se abrió ya como app) se explica, una vez terminado lo anterior,
 *   cómo agregar el Gestor a la pantalla de inicio. También se abre con BotonInstalar.
 */
export function ProveedorTour({ esAdmin, ofrecer, children }: { esAdmin: boolean; ofrecer: boolean; children: React.ReactNode }) {
  const pasos = useMemo(() => PASOS_TOUR.filter((p) => esAdmin || !p.soloAdmin), [esAdmin]);
  const [paso, setPaso] = useState<number | null>(null);
  const [oferta, setOferta] = useState(false);
  const guardado = useRef(false);
  const [instalar, setInstalar] = useState<null | "auto" | "manual">(null);
  const [puedeAutoInstalar, setPuedeAutoInstalar] = useState(false);
  const [eventoAndroid, setEventoAndroid] = useState<EventoInstalacion | null>(null);

  useEffect(() => {
    setPuedeAutoInstalar(debeOfrecerInstalar());
    const alPoder = (e: Event) => {
      e.preventDefault();
      setEventoAndroid(e as EventoInstalacion);
    };
    window.addEventListener("beforeinstallprompt", alPoder);
    return () => window.removeEventListener("beforeinstallprompt", alPoder);
  }, []);

  // El aviso de pantalla de inicio espera a que no haya otra ventana del tour abierta.
  useEffect(() => {
    if (!puedeAutoInstalar || oferta || paso !== null) return;
    const t = window.setTimeout(() => {
      setPuedeAutoInstalar(false);
      setInstalar("auto");
    }, 800);
    return () => window.clearTimeout(t);
  }, [puedeAutoInstalar, oferta, paso]);

  useEffect(() => {
    if (!ofrecer) return;
    let ahoraNo = false;
    try {
      ahoraNo = sessionStorage.getItem(CLAVE_AHORA_NO) === "1";
    } catch {}
    if (!ahoraNo) setOferta(true);
  }, [ofrecer]);

  const guardar = useCallback((valor: "completado" | "nunca") => {
    if (guardado.current) return;
    guardado.current = true;
    guardarPreferenciaTour(valor).catch(() => {});
  }, []);

  const abrirInstalar = useCallback(() => setInstalar("manual"), []);

  const iniciar = useCallback(() => {
    setInstalar(null);
    setOferta(false);
    setPaso(0);
  }, []);

  const terminar = useCallback(() => {
    setPaso(null);
    // Cerrar o terminar el tour cuenta como visto: no se vuelve a ofrecer al entrar.
    if (ofrecer) guardar("completado");
  }, [ofrecer, guardar]);

  return (
    <Contexto.Provider value={{ iniciar, abrirInstalar }}>
      {children}
      {oferta && (
        <Oferta
          onAceptar={iniciar}
          onAhoraNo={() => {
            setOferta(false);
            try {
              sessionStorage.setItem(CLAVE_AHORA_NO, "1");
            } catch {}
          }}
          onNunca={() => {
            setOferta(false);
            guardar("nunca");
          }}
        />
      )}
      {instalar && paso === null && !oferta && (
        <VentanaInstalar automatica={instalar === "auto"} eventoAndroid={eventoAndroid} onCerrar={() => setInstalar(null)} />
      )}
      {paso !== null && <Recorrido pasos={pasos} paso={paso} setPaso={setPaso} onTerminar={terminar} />}
    </Contexto.Provider>
  );
}

/** Botón para iniciar el tour cuando se quiera. */
export function BotonVerTour({ className }: { className?: string }) {
  const ctx = useContext(Contexto);
  return (
    <button type="button" data-tour="ver-tour" onClick={() => ctx?.iniciar()} className={className}>
      <span className="w-4 text-center">?</span>
      Ver tour
    </button>
  );
}

/** Botón para ver cómo agregar el Gestor a la pantalla de inicio del celular. */
export function BotonInstalar({ className }: { className?: string }) {
  const ctx = useContext(Contexto);
  return (
    <button type="button" data-tour="instalar" onClick={() => ctx?.abrirInstalar()} className={className}>
      <span className="w-4 text-center">📱</span>
      Agregar a inicio
    </button>
  );
}

function Oferta({ onAceptar, onAhoraNo, onNunca }: { onAceptar: () => void; onAhoraNo: () => void; onNunca: () => void }) {
  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="tour-oferta-titulo">
      <div className="w-full max-w-sm rounded-xl border-t-4 border-acento-500 bg-white p-5 shadow-xl">
        <div className="text-3xl">🧭</div>
        <h2 id="tour-oferta-titulo" className="mt-2 text-lg font-bold text-slate-900">¿Quieres un tour por la aplicación?</h2>
        <p className="mt-1 text-sm text-slate-600">
          Te mostramos paso a paso cómo crear tareas, cambiar su estado, filtrar y usar el mapa. Toma un par de minutos.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" className="btn-primario" onClick={onAceptar} autoFocus>Sí, mostrarme</button>
          <button type="button" className="btn-secundario" onClick={onAhoraNo}>Ahora no</button>
          <button type="button" className="mt-1 text-xs text-slate-500 underline hover:text-slate-700" onClick={onNunca}>
            No volver a mostrar
          </button>
        </div>
        <p className="mt-3 text-center text-xs text-slate-400">Siempre puedes verlo con el botón «Ver tour» del menú.</p>
      </div>
    </div>
  );
}

type Caja = { top: number; left: number; width: number; height: number };
const MARGEN = 6;

/** Busca el elemento visible marcado con `data-tour`. */
function buscar(objetivo: string): HTMLElement | null {
  const nodos = document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(objetivo)}"]`);
  for (const n of nodos) {
    const r = n.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return n;
  }
  return null;
}

function Recorrido({
  pasos,
  paso,
  setPaso,
  onTerminar,
}: {
  pasos: typeof PASOS_TOUR;
  paso: number;
  setPaso: (n: number) => void;
  onTerminar: () => void;
}) {
  const router = useRouter();
  const ruta = usePathname();
  const actual = pasos[paso];
  const [caja, setCaja] = useState<Caja | null>(null);
  const [listo, setListo] = useState(false);
  // En el celular, algunos elementos están dentro del menú ☰: en ese caso se destaca el botón del menú.
  const [enMenu, setEnMenu] = useState(false);
  const globo = useRef<HTMLDivElement>(null);
  const [posGlobo, setPosGlobo] = useState<{ top: number; left: number } | null>(null);
  const ultimo = paso === pasos.length - 1;

  // Llevar a la página del paso, si corresponde.
  useEffect(() => {
    if (actual.ruta && ruta !== actual.ruta) router.push(actual.ruta);
  }, [actual.ruta, ruta, router]);

  // Ubicar el elemento destacado (esperando a que cargue la página) y seguirlo si cambia de lugar.
  useEffect(() => {
    setListo(false);
    setCaja(null);
    setEnMenu(false);
    if (actual.ruta && ruta !== actual.ruta) return;
    if (!actual.objetivo) {
      setListo(true);
      return;
    }
    let el: HTMLElement | null = null;
    let intentos = 0;
    let temporizador: number | undefined;
    const encontrar = () => {
      const directo = buscar(actual.objetivo!);
      if (directo || !actual.enMenu) {
        setEnMenu(false);
        return directo;
      }
      const menu = buscar("menu-movil");
      if (menu) setEnMenu(true);
      return menu;
    };
    const medir = () => {
      if (!el || !el.isConnected || el.getBoundingClientRect().width === 0) el = encontrar();
      if (!el) return setCaja(null);
      const r = el.getBoundingClientRect();
      // Si el elemento es más grande que la pantalla, se destaca solo la parte visible.
      const top = Math.max(r.top - MARGEN, 4);
      const left = Math.max(r.left - MARGEN, 4);
      const bottom = Math.min(r.bottom + MARGEN, window.innerHeight - 4);
      const right = Math.min(r.right + MARGEN, window.innerWidth - 4);
      if (bottom <= top || right <= left) return setCaja(null);
      setCaja({ top, left, width: right - left, height: bottom - top });
    };
    const esperar = () => {
      el = encontrar();
      if (el || intentos++ > 30) {
        if (el) {
          const alto = el.getBoundingClientRect().height > window.innerHeight * 0.6;
          el.scrollIntoView({ block: alto ? "start" : "center", inline: "center", behavior: "instant" as ScrollBehavior });
        }
        medir();
        setListo(true);
      } else temporizador = window.setTimeout(esperar, 100);
    };
    esperar();
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.clearTimeout(temporizador);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [actual, ruta]);

  // Ubicar el globo junto al elemento destacado (abajo, arriba o al lado según el espacio).
  useLayoutEffect(() => {
    const g = globo.current;
    if (!g || !caja) return setPosGlobo(null);
    const W = window.innerWidth;
    const H = window.innerHeight;
    const gw = g.offsetWidth;
    const gh = g.offsetHeight;
    const sep = 12;
    let top: number;
    let left: number;
    // Elementos angostos con espacio a la derecha (como el menú lateral): el globo va al lado.
    const altoCentrado = caja.top + caja.height / 2 - gh / 2;
    if (caja.width < 260 && caja.left + caja.width + sep + gw <= W - 8 && altoCentrado >= 8 && altoCentrado + gh <= H - 8) {
      top = caja.top + caja.height / 2 - gh / 2;
      left = caja.left + caja.width + sep;
    } else if (caja.top + caja.height + sep + gh <= H - 8) {
      top = caja.top + caja.height + sep;
      left = caja.left;
    } else if (caja.top - sep - gh >= 8) {
      top = caja.top - sep - gh;
      left = caja.left;
    } else if (caja.left + caja.width + sep + gw <= W - 8) {
      top = caja.top;
      left = caja.left + caja.width + sep;
    } else {
      top = H - gh - 8;
      left = caja.left;
    }
    left = Math.max(8, Math.min(left, W - gw - 8));
    top = Math.max(8, Math.min(top, H - gh - 8));
    setPosGlobo({ top, left });
  }, [caja, paso, listo]);

  // Teclado: Esc cierra, flechas avanzan o retroceden.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTerminar();
      else if (e.key === "ArrowRight") ultimo ? onTerminar() : setPaso(paso + 1);
      else if (e.key === "ArrowLeft" && paso > 0) setPaso(paso - 1);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [paso, ultimo, onTerminar, setPaso]);

  const centrado = !caja;

  return (
    <div className="fixed inset-0 z-[1200]" role="dialog" aria-modal="true" aria-labelledby="tour-titulo">
      {/* Fondo oscurecido; con elemento destacado, la "ventana" se hace con una sombra enorme. */}
      {caja ? (
        <div
          className="pointer-events-none fixed rounded-lg ring-2 ring-acento-500 transition-all duration-200"
          style={{ ...caja, boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.55)" }}
        />
      ) : (
        <div className="fixed inset-0 bg-slate-900/55" />
      )}
      {/* Capa que bloquea clics fuera del globo mientras dura el tour. */}
      <div className="fixed inset-0" />
      <div
        ref={globo}
        className={`fixed w-[min(22rem,calc(100vw-16px))] rounded-xl border-t-4 border-acento-500 bg-white p-4 shadow-2xl transition-opacity ${
          listo ? "opacity-100" : "opacity-0"
        } ${centrado ? "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" : ""}`}
        style={!centrado && posGlobo ? { top: posGlobo.top, left: posGlobo.left } : undefined}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="tour-titulo" className="text-base font-bold leading-snug text-slate-900">{actual.titulo}</h2>
          <button type="button" onClick={onTerminar} className="-mr-1 -mt-1 rounded px-1.5 text-lg leading-none text-slate-400 hover:text-slate-700" aria-label="Cerrar tour">
            ×
          </button>
        </div>
        <div className="mt-2 space-y-2 text-sm text-slate-600">
          {actual.texto.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {enMenu && (
            <p className="rounded-lg bg-marca-50 px-3 py-2 text-marca-700">
              En el celular lo encuentras en el menú <strong>☰</strong> de arriba a la derecha.
            </p>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">{paso + 1} de {pasos.length}</span>
          <div className="flex gap-2">
            {paso === 0 ? (
              <button type="button" className="btn-secundario py-1.5" onClick={onTerminar}>Cerrar</button>
            ) : (
              <button type="button" className="btn-secundario py-1.5" onClick={() => setPaso(paso - 1)}>Atrás</button>
            )}
            <button type="button" className="btn-primario py-1.5" onClick={() => (ultimo ? onTerminar() : setPaso(paso + 1))} autoFocus>
              {ultimo ? "Terminar" : paso === 0 ? "Comenzar" : "Siguiente"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

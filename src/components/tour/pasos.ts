/**
 * Pasos del tour guiado. Cada paso puede:
 * - `ruta`: llevar a la persona a esa página antes de mostrarse.
 * - `objetivo`: valor de `data-tour` del elemento que se destaca. Si no se encuentra
 *   (por ejemplo, porque la pantalla es angosta), el paso se muestra al centro.
 * - `soloAdmin`: mostrarse solo a administradores.
 * - `enMenu`: en el celular el elemento está dentro del menú ☰ (arriba a la derecha);
 *   si no está a la vista, se destaca ese botón y se agrega un aviso.
 */
export type PasoTour = {
  titulo: string;
  texto: string[];
  ruta?: string;
  objetivo?: string;
  soloAdmin?: boolean;
  enMenu?: boolean;
};

export const PASOS_TOUR: PasoTour[] = [
  {
    titulo: "¡Bienvenida y bienvenido! 👋",
    texto: [
      "Este es el Gestor Territorial: aquí el equipo registra y sigue las tareas de cada macrosector.",
      "Te mostramos lo principal en un par de minutos. Puedes salir cuando quieras con «Cerrar» o la tecla Esc.",
    ],
  },
  {
    titulo: "Panel: lo urgente primero",
    texto: [
      "Al entrar ves cuántas tareas hay pendientes en total, cuántas están vencidas, cuáles vencen pronto, las recién ingresadas y las que tienes a tu cargo.",
      "Haz clic en cualquiera de estos números para ver esa lista completa.",
    ],
    ruta: "/",
    objetivo: "cifras",
  },
  {
    titulo: "Crear una tarea",
    texto: [
      "Con este botón registras una tarea nueva: título, macrosector, importancia (alta, media o baja), responsable y contraparte.",
      "La fecha de término la define la persona responsable. Si no la cambias, queda en 15 días.",
    ],
    ruta: "/",
    objetivo: "nueva-tarea",
  },
  {
    titulo: "Buscar, filtrar y ordenar",
    texto: [
      "En «Tareas» está el listado completo. Usa el buscador y los filtros (estado, macrosector, responsable, plazo…) para encontrar lo que necesitas.",
      "En «Ordenar por» eliges si ver primero lo que vence antes, lo más importante o lo más reciente.",
    ],
    ruta: "/tareas",
    objetivo: "filtros",
  },
  {
    titulo: "Abrir una tarea y cambiar su estado",
    texto: [
      "Haz clic en una tarea para abrirla en una ventana emergente con todo su detalle.",
      "El menú de la derecha cambia el estado sin abrirla. Toda tarea abierta está Pendiente, y se cierra como Resuelto, Fallido o Descartado. Las recién ingresadas llevan además la marca «Nueva».",
    ],
    ruta: "/tareas",
    objetivo: "lista",
  },
  {
    titulo: "Adjuntos y correos",
    texto: [
      "Dentro de cada tarea (botón «Abrir ficha completa» de la ventana emergente) puedes subir archivos y asociar correos: pega el enlace al correo o adjunta el archivo .eml.",
      "Ahí también quedan las notas de seguimiento, las subtareas y el historial de cambios.",
    ],
  },
  {
    titulo: "Vista por macrosector",
    texto: ["Los macrosectores son la gran categoría de las tareas: territorios (San Luis, Lo Hermida, La Faena…) y temas como Administrativo o Político. Aquí ves cómo va cada uno y, al entrar, todas sus tareas."],
    objetivo: "nav-/macrosectores",
    enMenu: true,
  },
  {
    titulo: "Mapa",
    texto: ["Las tareas que tienen ubicación aparecen en el mapa, con colores según qué tan cerca está su plazo."],
    objetivo: "nav-/mapa",
    enMenu: true,
  },
  {
    titulo: "Calendario e indicadores",
    texto: [
      "«Calendario» muestra las tareas según su fecha de término.",
      "«Indicadores» resume cuántas tareas entran y salen, y el desempeño por tema y macrosector.",
    ],
    objetivo: "nav-/calendario",
  },
  {
    titulo: "Contrapartes",
    texto: [
      "Es el directorio de vecinos, divisiones municipales e instituciones con las que se coordinan las tareas.",
      "Si registras una contraparte aquí, después la puedes elegir en cualquier tarea.",
    ],
    objetivo: "nav-/contrapartes",
    enMenu: true,
  },
  {
    titulo: "Usuarios (administración)",
    texto: [
      "Aquí creas a las personas del equipo y eliges si son Gestor o Administrador.",
      "Luego cada persona entra a «Crear mi cuenta», confirma su correo y define su contraseña.",
    ],
    objetivo: "nav-/admin/usuarios",
    enMenu: true,
    soloAdmin: true,
  },
  {
    titulo: "Importar Excel (administración)",
    texto: ["Sube la planilla del equipo (formato «Tareas GESCOM») y las tareas se cargan solas en el sistema."],
    objetivo: "nav-/admin/importar",
    enMenu: true,
    soloAdmin: true,
  },
  {
    titulo: "¡Listo!",
    texto: [
      "Si quieres repasar, puedes volver a ver este tour cuando quieras con el botón «Ver tour».",
      "Y con «Agregar a inicio» ves cómo dejar el Gestor como app en la pantalla de tu celular.",
    ],
    objetivo: "ver-tour",
    enMenu: true,
  },
];

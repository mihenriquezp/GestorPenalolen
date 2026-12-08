import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const rolEnum = pgEnum("rol", ["administrador", "gestor"]);
export const estadoUsuarioEnum = pgEnum("estado_usuario", [
  "sin_cuenta", // creado por un administrador, nadie lo ha reclamado
  "pendiente", // alguien lo eligió y está verificando su correo
  "activo",
  "inactivo",
]);
export const estadoTareaEnum = pgEnum("estado_tarea", [
  "pendiente",
  "resuelto", // cierre exitoso
  "fallido", // cierre con fracaso
  "descartado", // cierre sin fracaso (antes «anulado»)
]);
export const importanciaEnum = pgEnum("importancia", ["alta", "media", "baja"]);

export const usuarios = pgTable(
  "usuarios",
  {
    id: serial("id").primaryKey(),
    nombre: text("nombre").notNull(),
    cargo: text("cargo"),
    email: text("email"),
    passwordHash: text("password_hash"),
    rol: rolEnum("rol").notNull().default("gestor"),
    estado: estadoUsuarioEnum("estado").notNull().default("sin_cuenta"),
    emailVerificadoEn: timestamp("email_verificado_en", { withTimezone: true }),
    /** Tour guiado: null = aún no responde, "completado" = lo vio, "nunca" = no quiere que se le ofrezca. */
    tour: text("tour"),
    /** Otros nombres de la misma persona (p. ej. «Santi»): la importación del Excel los reconoce. */
    alias: text("alias").array().notNull().default(sql`'{}'::text[]`),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("usuarios_email_idx").on(sql`lower(${t.email})`)],
);

export const tokensVerificacion = pgTable("tokens_verificacion", {
  token: text("token").primaryKey(),
  usuarioId: integer("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  proposito: text("proposito").notNull(), // "registro" | "recuperar"
  expiraEn: timestamp("expira_en", { withTimezone: true }).notNull(),
  usadoEn: timestamp("usado_en", { withTimezone: true }),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Macrosectores (la gran categoría de las tareas: mezcla lugar y tipo de tarea).
 * La tabla conserva su nombre histórico «barrios» para no reescribir datos ni código interno.
 * `geometria` guarda un GeoJSON (Polygon o MultiPolygon) cuando se cargue.
 */
export const barrios = pgTable("barrios", {
  id: serial("id").primaryKey(),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
  alias: text("alias").array().notNull().default(sql`'{}'::text[]`),
  color: text("color").notNull().default("#2563eb"),
  geometria: jsonb("geometria"),
  /** Posición en las listas (menor = primero). */
  orden: integer("orden").notNull().default(100),
});

export const tiposTarea = pgTable("tipos_tarea", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull().unique(),
  color: text("color").notNull().default("#64748b"),
});

export const contrapartes = pgTable("contrapartes", {
  id: serial("id").primaryKey(),
  area: text("area").notNull(), // p. ej. "Vecino/a", "DOM", "DIDECO", "Aguas Andinas"
  nombre: text("nombre"),
  contacto: text("contacto"),
  notas: text("notas"),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const etiquetas = pgTable("etiquetas", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull().unique(),
});

export const tareas = pgTable(
  "tareas",
  {
    id: serial("id").primaryKey(),
    padreId: integer("padre_id").references((): AnyPgColumn => tareas.id, { onDelete: "cascade" }),
    tipoId: integer("tipo_id").references(() => tiposTarea.id),
    titulo: text("titulo").notNull(),
    tema: text("tema"),
    descripcion: text("descripcion"),
    estado: estadoTareaEnum("estado").notNull().default("pendiente"),
    importancia: importanciaEnum("importancia").notNull().default("media"),
    esNudo: boolean("es_nudo").notNull().default(false),
    barrioId: integer("barrio_id").references(() => barrios.id),
    direccion: text("direccion"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    responsableId: integer("responsable_id").references(() => usuarios.id),
    /** Fecha en que ingresó el requerimiento al equipo. */
    fechaIngreso: date("fecha_ingreso", { mode: "string" }).notNull().default(sql`CURRENT_DATE`),
    /** Fecha real en que comenzó el problema (puede ser anterior al ingreso). */
    fechaProblema: date("fecha_problema", { mode: "string" }),
    /** Plazo comprometido (fecha de término). */
    fechaTermino: date("fecha_termino", { mode: "string" }),
    /** Fecha de cierre (resuelto, fallido o descartado). */
    fechaCierre: date("fecha_cierre", { mode: "string" }),
    resultado: text("resultado"),
    origen: text("origen"), // de dónde vino: importación Excel, formulario, etc.
    creadoPorId: integer("creado_por_id").references(() => usuarios.id),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("tareas_padre_idx").on(t.padreId),
    index("tareas_estado_idx").on(t.estado),
    index("tareas_termino_idx").on(t.fechaTermino),
    index("tareas_barrio_idx").on(t.barrioId),
  ],
);

export const tareaEtiquetas = pgTable(
  "tarea_etiquetas",
  {
    tareaId: integer("tarea_id")
      .notNull()
      .references(() => tareas.id, { onDelete: "cascade" }),
    etiquetaId: integer("etiqueta_id")
      .notNull()
      .references(() => etiquetas.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.tareaId, t.etiquetaId] })],
);

export const tareaContrapartes = pgTable(
  "tarea_contrapartes",
  {
    tareaId: integer("tarea_id")
      .notNull()
      .references(() => tareas.id, { onDelete: "cascade" }),
    contraparteId: integer("contraparte_id")
      .notNull()
      .references(() => contrapartes.id, { onDelete: "cascade" }),
    rol: text("rol"),
  },
  (t) => [primaryKey({ columns: [t.tareaId, t.contraparteId] })],
);

/** Interconexión entre tareas: `bloqueadaId` no puede avanzar hasta que `nudoId` se cierre. */
export const dependencias = pgTable(
  "dependencias",
  {
    nudoId: integer("nudo_id")
      .notNull()
      .references(() => tareas.id, { onDelete: "cascade" }),
    bloqueadaId: integer("bloqueada_id")
      .notNull()
      .references(() => tareas.id, { onDelete: "cascade" }),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.nudoId, t.bloqueadaId] })],
);

export const notas = pgTable("notas", {
  id: serial("id").primaryKey(),
  tareaId: integer("tarea_id")
    .notNull()
    .references(() => tareas.id, { onDelete: "cascade" }),
  autorId: integer("autor_id").references(() => usuarios.id),
  texto: text("texto").notNull(),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

export const adjuntos = pgTable("adjuntos", {
  id: serial("id").primaryKey(),
  tareaId: integer("tarea_id")
    .notNull()
    .references(() => tareas.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  tipoMime: text("tipo_mime"),
  tamano: integer("tamano"),
  blobUrl: text("blob_url"),
  datos: bytea("datos"),
  subidoPorId: integer("subido_por_id").references(() => usuarios.id),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

/** Correos asociados: un archivo .eml adjunto y/o un enlace al correo. */
export const correos = pgTable("correos", {
  id: serial("id").primaryKey(),
  tareaId: integer("tarea_id")
    .notNull()
    .references(() => tareas.id, { onDelete: "cascade" }),
  asunto: text("asunto"),
  remitente: text("remitente"),
  fecha: timestamp("fecha", { withTimezone: true }),
  enlace: text("enlace"),
  adjuntoId: integer("adjunto_id").references(() => adjuntos.id, { onDelete: "set null" }),
  subidoPorId: integer("subido_por_id").references(() => usuarios.id),
  creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
});

/** Memoria del sistema: cada cambio relevante queda registrado. */
export const historial = pgTable(
  "historial",
  {
    id: serial("id").primaryKey(),
    tareaId: integer("tarea_id")
      .notNull()
      .references(() => tareas.id, { onDelete: "cascade" }),
    usuarioId: integer("usuario_id").references(() => usuarios.id),
    campo: text("campo").notNull(),
    valorAnterior: text("valor_anterior"),
    valorNuevo: text("valor_nuevo"),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("historial_tarea_idx").on(t.tareaId)],
);

/** Ajustes generales del sistema (clave → valor), p. ej. el responsable por defecto. */
export const ajustes = pgTable("ajustes", {
  clave: text("clave").primaryKey(),
  valor: text("valor"),
  actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Mesa de seguridad: seguimiento aparte de las tareas (hoja «Mesa de seguridad» del Excel).
 * Cada fila es un tema o caso revisado en la mesa, con su sector, dirección y seguimiento.
 */
export const mesaSeguridad = pgTable(
  "mesa_seguridad",
  {
    id: serial("id").primaryKey(),
    /** Fecha de la mesa en que se trató el tema. */
    fecha: date("fecha", { mode: "string" }),
    tema: text("tema").notNull(),
    /** Qué se acordó o qué se sabe (columna «Acción» del Excel). */
    accion: text("accion"),
    barrioId: integer("barrio_id").references(() => barrios.id, { onDelete: "set null" }),
    /** Sector tal como venía escrito, si no se reconoció como macrosector. */
    sector: text("sector"),
    direccion: text("direccion"),
    descripcion: text("descripcion"),
    /** Comentario de seguimiento (columna sin nombre «Columna 1» del Excel). */
    seguimiento: text("seguimiento"),
    estado: estadoTareaEnum("estado").notNull().default("pendiente"),
    fechaCierre: date("fecha_cierre", { mode: "string" }),
    /** true cuando alguien lo modificó en la app: la reimportación ya no pisa sus textos. */
    editado: boolean("editado").notNull().default(false),
    origen: text("origen"),
    creadoPorId: integer("creado_por_id").references(() => usuarios.id, { onDelete: "set null" }),
    creadoEn: timestamp("creado_en", { withTimezone: true }).notNull().defaultNow(),
    actualizadoEn: timestamp("actualizado_en", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("mesa_seguridad_fecha_idx").on(t.fecha), index("mesa_seguridad_estado_idx").on(t.estado)],
);

export type Usuario = typeof usuarios.$inferSelect;
export type Tarea = typeof tareas.$inferSelect;
export type TemaMesa = typeof mesaSeguridad.$inferSelect;
export type Barrio = typeof barrios.$inferSelect;
export type EstadoTarea = (typeof estadoTareaEnum.enumValues)[number];
export type Importancia = (typeof importanciaEnum.enumValues)[number];

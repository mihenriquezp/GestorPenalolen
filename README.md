# Gestor Territorial Peñalolén

Sistema de seguimiento de tareas del equipo de gestión territorial de la Municipalidad de Peñalolén.
Funciona como un sistema de tickets: cada requerimiento guarda su fecha de ingreso, la fecha real en que partió
el problema, el plazo comprometido y la fecha de cierre, para medir si se resolvió a tiempo.

## Qué incluye

- **Ingreso con correo institucional** (`@peñalolen.cl` o `@penalolen.cl`). Un administrador crea a las personas;
  cada una entra a «Crear mi cuenta», elige su nombre, confirma su correo y define su contraseña.
  Perfiles: **Administrador** y **Gestor**.
- **Tareas** con tipo (GESCOM, Mesa de seguridad, DIDECO), tema, etiquetas, barrio, dirección y punto en el mapa,
  responsable, importancia (Alta/Media/Baja), estado, resultado, notas de seguimiento, archivos adjuntos y correos
  (archivo `.eml` o enlace).
- **Estados**: Pendiente; y tres formas de cierre:
  Resuelto, Fallido (no se gestionó a tiempo) y Descartado (ya no se necesitaba, no cuenta como fracaso).
  Las tareas pendientes ingresadas hace 3 días o menos llevan la insignia «Nueva».
- **Plazo** por defecto de 15 días desde el ingreso; el responsable lo puede cambiar.
- **Subtareas**, **contrapartes** (directorio reutilizable de vecinos, divisiones e instituciones, asignables a tareas
  o subtareas) y **tareas nudo** (interconexiones: una tarea bloquea a otra hasta cerrarse).
- **Historial**: cada cambio queda registrado (memoria del sistema).
- **Vistas**: panel con vencidas y por vencer, listado con filtros y ordenamientos (plazo, importancia, estado, tema,
  barrio, tipo, etiqueta), vista por barrio, calendario de plazos, mapa e indicadores (nivel de servicio,
  entrada y salida de requerimientos por mes o semana, tiempos de resolución, por barrio, tipo, tema, responsable
  y etiqueta).
- **Importador del Excel** del equipo: solo la primera hoja («Tareas GESCOM»); las demás hojas se ignoran.
- **Carga de barrios georreferenciados** (GeoJSON) para pintar los polígonos en los mapas.

Tecnología: Next.js 15, Postgres (Neon o Supabase) con Drizzle, Vercel Blob para archivos y Resend para correos.

## Cómo publicarla (paso a paso, sin programar)

Necesitas cuentas gratuitas en [Vercel](https://vercel.com) (entra con tu GitHub) y [Resend](https://resend.com).

1. **Crear el proyecto en Vercel**
   - En Vercel: *Add New… → Project* → elige el repositorio `GestorPenalolen` → *Import*.
   - Antes de apretar *Deploy*, abre *Environment Variables* y agrega:
     - `AUTH_SECRET`: un texto largo al azar (mínimo 32 caracteres). Puedes generarlo en
       [este enlace](https://generate-secret.vercel.app/32).
     - `ADMIN_EMAIL`: tu correo institucional (será el primer administrador).
     - `ADMIN_NOMBRE`: tu nombre.
     - `ADMIN_PASSWORD`: una contraseña inicial (podrás cambiarla con «Olvidé mi contraseña»).
   - Aprieta *Deploy*. La app todavía no funcionará porque falta la base de datos; es normal.

2. **Conectar la base de datos**
   - En el proyecto de Vercel: pestaña *Storage → Create Database → Neon (Postgres)* → acepta y elige la región
     *São Paulo* o *Washington* → *Connect*. Vercel agrega sola la variable `DATABASE_URL`.

3. **Conectar el almacenamiento de archivos**
   - En *Storage → Create → Blob* → *Connect*. Vercel agrega `BLOB_READ_WRITE_TOKEN`.
   - (Si te lo saltas, los adjuntos se guardan en la base de datos; funciona, pero ocupa más espacio).

4. **Volver a desplegar**
   - Pestaña *Deployments* → en el último, menú `⋯` → *Redeploy*. Esta vez crea las tablas, los barrios y tu usuario
     administrador. Al terminar, abre la dirección que te da Vercel e ingresa con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

5. **Correos de confirmación (Resend)**
   - En Resend: *API Keys → Create API Key* → cópiala.
   - En Vercel → *Settings → Environment Variables*: agrega `RESEND_API_KEY` con esa clave y vuelve a desplegar.
   - Mientras Resend use su dominio de prueba, solo puede enviar correos a la dirección con que creaste la cuenta de
     Resend. Para enviar a todo el equipo, en Resend → *Domains → Add Domain*, agrega un dominio y pide a TI que
     agregue los registros DNS que indica Resend. Luego define `EMAIL_FROM`, por ejemplo
     `Gestor Territorial <gestor@tu-dominio.cl>`.
   - **Mientras tanto** la app funciona igual: en *Administración → Usuarios → Opciones → Reenviar enlace de
     activación*, la app muestra el enlace para que se lo envíes tú a la persona.

6. **Cargar los datos**
   - *Administración → Importar Excel* → sube la planilla de tareas.
   - *Administración → Barrios y mapa* → revisa los códigos y nombres de barrio; cuando tengas el archivo
     georreferenciado, súbelo en formato GeoJSON.
   - *Administración → Usuarios* → crea a cada persona del equipo y pídele que entre a «Crear mi cuenta».

### Variables de entorno

| Variable | Obligatoria | Para qué sirve |
|---|---|---|
| `DATABASE_URL` | Sí | Conexión a Postgres (Vercel la agrega al conectar Neon). |
| `AUTH_SECRET` | Sí | Firma las sesiones. Texto aleatorio de 32+ caracteres. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NOMBRE` | Primera vez | Crea el primer administrador si no existe ninguno. |
| `ALLOWED_EMAIL_DOMAINS` | No | Dominios permitidos. Por defecto `peñalolen.cl,penalolen.cl`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | No | Envío de correos de confirmación. |
| `BLOB_READ_WRITE_TOKEN` | No | Guarda adjuntos en Vercel Blob. |
| `APP_URL` | No | Dirección pública para los enlaces de los correos (en Vercel se detecta sola). |

## Desarrollo local

```bash
npm install
cp .env.example .env      # completa DATABASE_URL y AUTH_SECRET
npm run db:migrar         # crea tablas, barrios y el administrador inicial
npm run importar -- "Tareas GESCOM.xlsx"   # opcional: datos de ejemplo
npm run dev
```

Si cambias `src/db/schema.ts`, genera la migración con `npm run db:generar` y súbela junto con el cambio.

## Supuestos a confirmar

- Barrios iniciales: LH = Lo Hermida, SL = San Luis, LF = La Faena, PA = Peñalolén Alto, PN = Peñalolén Norte.
  Se pueden editar en *Administración → Barrios y mapa*.
- El Excel no trae fecha de ingreso ni de cierre: al importar se estima ingreso = vencimiento − 15 días y
  cierre = vencimiento. Las tareas creadas en la app sí guardan las fechas reales.
- Importación: si la primera columna del Excel (casilla «Check»/«Listo») está en VERDADERO, la tarea queda
  *Resuelto*; las demás quedan *Pendiente*. El texto de la columna «Estado» se guarda como nota. Al volver a importar, por defecto se
  actualizan las tareas ya importadas (misma hoja, título, tema y vencimiento) en vez de duplicarlas, y no se
  cambia el estado de las que alguien ya modificó en la app.
- Nivel de servicio = tareas resueltas a tiempo ÷ (resueltas + fallidas + abiertas con plazo vencido).
  Las descartadas no cuentan.

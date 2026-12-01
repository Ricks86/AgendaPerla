# Architectura.md — AgendaPerla

> **Estado:** v1.0 (Aprobado para guiar la implementación por Sprints)  
> **Documentos relacionados:** [ProductoRequeriments.md](./ProductoRequeriments.md) | [DesignSystem.md](./DesignSystem.md)

---

## 1. Visión Arquitectónica

**AgendaPerla** utiliza una arquitectura **Fullstack Serverless** basada en **Next.js (App Router)** desplegado en **Vercel**, con **Supabase** como plataforma de base de datos PostgreSQL, autenticación y seguridad por filas (**RLS**).

Toda lógica sensible (validación de código maestro de invitación, envío de correos con **Brevo**, parseo de lenguaje natural con **Gemini API** y cruce de disponibilidad sin filtrar ramos privados) se ejecuta exclusivamente en el servidor (Server Actions / Route Handlers).

```
┌──────────────────────────────────────────────────────────┐
│                 Cliente PWA (Next.js)                    │
│  React + Tailwind + Framer Motion + Zustand + PIN Lock   │
└──────────────┬───────────────────────────┬───────────────┘
               │ (Supabase Client + RLS)   │ (Server Actions / API Routes)
               ▼                           ▼
┌──────────────────────────┐   ┌───────────────────────────┐
│   Supabase (PostgreSQL)  │◄──┤   Next.js Server Layer    │
│   Auth + Tablas + RLS    │   │  (Vercel Serverless)      │
└──────────────────────────┘   └───┬──────────┬─────────┬──┘
                                   │          │         ▲
                     Brevo REST ───┘          │         │ Cron HTTP
                                              ▼         │ (CRON_SECRET)
                                        Gemini API   ┌──┴──────────────┐
                                                     │ Cron Externo    │
                                                     │ (cron-job.org)  │
                                                     └─────────────────┘
```

---

## 2. Estructura de Carpetas (`AgendaPerla`)

```text
AgendaPerla/
├── docs/
│   ├── ProductoRequeriments.md
│   ├── DesignSystem.md
│   └── Architectura.md
├── public/
│   ├── manifest.json
│   └── icons/                     # Iconos PWA
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx     # Correo + contraseña
│   │   │   └── register/page.tsx  # Correo + contraseña + código maestro
│   │   ├── (app)/
│   │   │   ├── layout.tsx         # Sidebar (PC) + BottomNav (Móvil) + PIN Gate
│   │   │   ├── page.tsx           # Mi Semana (Grilla 7 días)
│   │   │   ├── group/page.tsx     # Juntadas, Votaciones y Disponibilidad Grupal
│   │   │   ├── academic/page.tsx  # Ramos, Evaluaciones y Calculadora de Notas
│   │   │   ├── ai/page.tsx        # Asistente IA (Lenguaje Natural)
│   │   │   └── settings/page.tsx  # Temas, Privacidad de Horario, PIN, Admin Code
│   │   ├── api/
│   │   │   ├── auth/register/route.ts
│   │   │   ├── availability/cross/route.ts
│   │   │   ├── ai/parse/route.ts
│   │   │   └── cron/reminders/route.ts
│   │   ├── layout.tsx             # ThemeProvider + MotionConfig + Fuentes
│   │   └── globals.css            # Tokens CSS de los 10 temas
│   ├── components/
│   │   ├── layout/                # Sidebar, BottomNav, QuickCreateFAB, PinLockScreen
│   │   ├── calendar/              # WeeklyGrid7Days, DayColumn, EventModal
│   │   ├── academic/              # CourseModal, EvaluationModal, GradesGuide
│   │   ├── group/                 # HangoutCard, PollModal, AvailabilityHeatmap
│   │   ├── ai/                    # AIChatBox, AIActionPreviewCard
│   │   └── ui/                    # Primitivas animadas (Modal, Button, Badge, Skeleton)
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts          # Browser client (anon key)
│   │   │   ├── server.ts          # Server Component / Action client (cookies)
│   │   │   └── admin.ts           # Service Role client (solo API routes protegidas)
│   │   ├── brevo.ts               # Cliente HTTP para Brevo Transactional Emails
│   │   ├── gemini.ts              # Cliente Gemini API + JSON Schema estricto
│   │   └── pin.ts                 # Hash SHA-256 / verificación de PIN local
│   ├── store/
│   │   └── useAppStore.ts         # Estado UI cliente (tema activo, vista móvil, filtros)
│   ├── types/
│   │   └── index.ts               # Tipos de dominio (Academic, Events, Polls, Themes)
│   └── utils/
│       ├── timeUtils.ts           # Adaptado de CalendarApp (formato 24h, rangos)
│       ├── gradeUtils.ts          # Adaptado de CalendarApp (escala 1.0–7.0)
│       ├── availabilityUtils.ts   # Evolución de compareUtils.ts para N amigos
│       └── theme.ts               # Catálogo de 10 temas y helpers DOM
└── .env.local                     # Variables secretas (nunca commitear)
```

---

## 3. Modelo de Base de Datos (Supabase / PostgreSQL)

### Tablas Principales

1. **`profiles`**
   * `id` (`uuid`, PK, FK -> `auth.users.id`)
   * `display_name` (`text`, not null)
   * `email` (`text`, not null)
   * `avatar_url` (`text`, nullable)
   * `role` (`text`, `'admin' | 'member'`, default `'member'`)
   * `theme_preference` (`text`, default `'pastel-green'`)
   * `is_dark_mode` (`boolean`, default `false`)
   * `pin_enabled` (`boolean`, default `false`)
   * `pin_hash` (`text`, nullable)
   * `email_notifications` (`boolean`, default `true`)
   * `created_at` (`timestamptz`)

2. **`group_settings`** *(Acceso exclusivo vía Service Role / Admin)*
   * `id` (`int`, PK, default `1`)
   * `invite_code_hash` (`text`, not null) — Código maestro regenerable por el admin.
   * `max_members` (`int`, default `15`) — Tope de seguridad para el grupo cerrado.
   * `updated_at` (`timestamptz`)

3. **`courses`** *(Módulo académico)*
   * `id` (`uuid`, PK), `user_id` (`uuid`, FK -> `profiles.id`)
   * `name`, `color`, `professor`, `details`, `is_finished` (`boolean`)
   * `has_substitutive` (`boolean`), `substitutive_grade` (`numeric(3,1)`)
   * `has_exam` (`boolean`), `exam_weight` (`int`), `exam_grade` (`numeric(3,1)`)

4. **`course_sessions`**
   * `id` (`uuid`, PK), `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE), `user_id` (`uuid`)
   * `day_of_week` (`smallint`, `CHECK (day_of_week BETWEEN 1 AND 7)`)
   * `start_time` (`time`), `end_time` (`time`), `room` (`text`)

5. **`evaluations`**
   * `id` (`uuid`, PK), `course_id` (`uuid`, FK -> `courses.id` ON DELETE CASCADE), `user_id` (`uuid`)
   * `title` (`text`), `date` (`date`), `time` (`time`), `notes` (`text`)
   * `weight` (`int`), `grade` (`numeric(3,1)`)

6. **`schedule_permissions`** *(Privacidad de horarios)*
   * `id` (`uuid`, PK)
   * `owner_id` (`uuid`, FK -> `profiles.id`)
   * `viewer_id` (`uuid`, nullable — si es `NULL`, aplica a todo el grupo)
   * `access_level` (`text`, `'busy_only' | 'full_detail'`)

7. **`availability_preferences`** *(Días/franjas preferidas para juntarse)*
   * `id` (`uuid`, PK), `user_id` (`uuid`, FK -> `profiles.id`)
   * `day_of_week` (`smallint`, `1..7`), `start_time` (`time`), `end_time` (`time`)
   * `preference_level` (`text`, `'preferred' | 'possible'`)

8. **`events`** *(Recordatorios propios, citas y juntadas)*
   * `id` (`uuid`, PK), `creator_id` (`uuid`, FK -> `profiles.id`)
   * `title` (`text`), `description` (`text`), `location` (`text`)
   * `category` (`text`: `'reminder' | 'hangout' | 'date' | 'personal'`)
   * `visibility` (`text`: `'private' | 'shared' | 'group'`)
   * `event_date` (`date`, nullable si está en votación), `start_time` (`time`), `end_time` (`time`, nullable)
   * `status` (`text`: `'draft_poll' | 'confirmed' | 'cancelled'`)
   * `reminder_minutes_before` (`int`, nullable — ej. `60` o `1440`)
   * `created_at` (`timestamptz`)

9. **`event_participants`**
   * `id` (`uuid`, PK), `event_id` (`uuid`, FK -> `events.id` ON DELETE CASCADE), `user_id` (`uuid`, FK -> `profiles.id`)
   * `rsvp_status` (`text`: `'pending' | 'attending' | 'not_attending' | 'reschedule'`)
   * `note` (`text`, nullable)

10. **`event_poll_options`** & **`event_poll_votes`**
    * `event_poll_options`: `id`, `event_id`, `proposed_date`, `start_time`, `end_time`
    * `event_poll_votes`: `id`, `option_id`, `user_id`, `vote` (`'yes' | 'no' | 'reschedule'`), `note`

11. **`notification_logs`** *(Idempotencia para Cron)*
    * `id` (`uuid`, PK), `event_id` (`uuid`), `user_id` (`uuid`), `type` (`text`), `sent_at` (`timestamptz`)
    * Índice único `(event_id, user_id, type)` para evitar envíos duplicados.

---

## 4. Seguridad, Privacidad (RLS) y PIN

* **Registro con Código Maestro (`/api/auth/register`):**
  1. Verifica `inviteCode` contra `group_settings.invite_code_hash`.
  2. Verifica que la cantidad actual de usuarios en `profiles` sea `< max_members` (15).
  3. Crea el usuario en Supabase Auth (`admin.auth.admin.createUser`) y su fila en `profiles`.
  4. El usuario con `role = 'admin'` puede regenerar el código maestro en cualquier momento desde `Ajustes`.
* **Row Level Security (RLS):**
  * `events`: Un usuario solo hace `SELECT` si `creator_id = auth.uid()`, o `visibility = 'group'`, o (`visibility = 'shared'` y su `auth.uid()` está en `event_participants`).
  * `courses` / `course_sessions`: Un usuario hace `SELECT` si es dueño o si el dueño le otorgó `'full_detail'` en `schedule_permissions`.
  * **Privacidad en cruce de disponibilidad (`/api/availability/cross`):** El servidor lee con privilegios las sesiones ocupadas y preferencias de los amigos seleccionados (solo de quienes tienen permiso `'busy_only'` o `'full_detail'`, o participan en la consulta), fusiona intervalos en bloques anónimos de *"Ocupado / Libre"* y devuelve únicamente las métricas y mejores horarios recomendados sin exponer nombres de ramos ni eventos privados.
* **PIN de 4 dígitos:** Actúa como **pantalla de bloqueo rápido** en la PWA sobre una sesión ya autenticada (no reemplaza al JWT de Supabase).

---

## 5. Flujo de Correos (Brevo) y Cron

* **Envío inmediato (Server Actions):** Al crear una juntada (`shared`/`group`), abrir una votación o confirmar fecha ganadora, el servidor llama a `POST https://api.brevo.com/v3/smtp/email` para los participantes que tengan `email_notifications = true`.
* **Recordatorios automáticos (`/api/cron/reminders`):**
  * Protegido con header `Authorization: Bearer <CRON_SECRET>`.
  * Un servicio cron gratuito (ej. `cron-job.org`) llama al endpoint cada **15 minutos**.
  * El endpoint busca eventos confirmados y recordatorios propios cuya hora caiga dentro de la ventana `reminder_minutes_before`, verifica que no exista registro en `notification_logs`, envía el correo vía Brevo y guarda el log.

---

## 6. Flujo del Asistente IA (Gemini API)

* **Clave centralizada y oculta:** Se utiliza una única `GEMINI_API_KEY` configurada por el administrador en las variables de entorno del servidor (`.env.local` y Vercel, nunca subida a GitHub ni expuesta al navegador). Los usuarios finales no ingresan ninguna API key.
* Endpoint `POST /api/ai/parse` (requiere usuario autenticado).
* **Guardrails anti-abuso (solo agenda):**
  * Límite estricto de longitud de entrada (máx. `400` caracteres) y *rate limiting* por `user_id` (ej. máx. 15 peticiones/hora o tabla/contador ligero) para proteger la cuota gratuita.
  * `systemInstruction` rígido + **Structured Output (`responseSchema`)** con `gemini-2.5-flash` sin chat abierto: la IA solo puede responder un JSON tipado con `action` en `['create_event', 'create_reminder', 'create_poll', 'out_of_scope']`. Cualquier petición ajena a agendar en `AgendaPerla` (preguntas generales, código, tareas, etc.) retorna `out_of_scope` con un mensaje corto fijo.
* Para acciones válidas, devuelve título, fecha, hora, lugar, categoría, visibilidad e invitados sugeridos.
* **Regla de seguridad:** La IA **nunca escribe directo en la base de datos**. La UI muestra una tarjeta de vista previa editable y solo al hacer clic en **"Confirmar"** se invoca la Server Action correspondiente.

---

## 7. Mapa de Reutilización desde `CalendarApp`

| Origen en `CalendarApp` | Destino en `AgendaPerla` | Acción |
| :--- | :--- | :--- |
| `src/utils/gradeUtils.ts` | `src/utils/gradeUtils.ts` | Reutilizar lógica de escala 1.0–7.0, ponderación, examen y sustitutiva. |
| `src/utils/timeUtils.ts` | `src/utils/timeUtils.ts` | Reutilizar utilidades de formato 24h y cálculo de duraciones. |
| `src/utils/compareUtils.ts` | `src/utils/availabilityUtils.ts` | Generalizar algoritmo de huecos libres de 2 personas a N amigos. |
| `src/utils/theme.ts` | `src/utils/theme.ts` | Conservar los 4 pasteles y expandir a los 10 temas CSS. |
| `src/components/common/TimeInput24.tsx` | `src/components/ui/TimeInput24.tsx` | Reutilizar y estilizar con tokens CSS + Framer Motion. |
| `src/components/evaluations/*` | `src/components/academic/*` | Adaptar modales y guía de notas al nuevo Design System. |
| `src/services/gistService.ts`, `SetupCredentials.tsx`, `ProfileSelector.tsx` | — | **Descartados** (reemplazados por Supabase Auth + PostgreSQL). |

---

## 8. Variables de Entorno Necesarias

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Brevo (Correos)
BREVO_API_KEY=
BREVO_SENDER_EMAIL=
BREVO_SENDER_NAME=AgendaPerla

# Gemini API (Asistente IA)
GEMINI_API_KEY=

# Seguridad de Cron y App
CRON_SECRET=
NEXT_PUBLIC_APP_URL=
```

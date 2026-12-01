# ProductoRequeriments.md — AgendaPerla

> **Estado:** Borrador v1.0 (Aprobado para guiar Arquitectura y Design System)  
> **Proyecto origen de referencia:** `CalendarApp` (módulo académico, temas pastel base, utilidades de tiempo y notas).  
> **Alcance de usuarios:** Privado — Grupo cerrado de amigos (10 a 15 cuentas máximo, distribuido vía Discord como PWA).

---

## 1. Visión del Producto

**AgendaPerla** es una aplicación web progresiva (**PWA**) privada para un grupo de amigos universitarios. Combina:
1. La gestión académica personal heredada de `CalendarApp` (horarios, ramos, evaluaciones y cálculo de notas en escala chilena 1.0–7.0), ampliada a **los 7 días de la semana**.
2. Una agenda social con **privacidad granular**, diseñada para coordinar juntadas grupales, salidas de subgrupos, citas de pareja y recordatorios personales.
3. Herramientas inteligentes de coordinación: cruce de disponibilidad grupal con métricas, votaciones de fecha/reagendamiento, notificaciones/recordatorios por correo vía **Brevo** y un **asistente con IA** para crear eventos o recordatorios desde lenguaje natural.

---

## 2. Stack Tecnológico Definido

| Capa | Tecnología | Justificación / Límite Gratuito |
| :--- | :--- | :--- |
| **Framework Fullstack** | **Next.js (App Router) + TypeScript** | Frontend y API Routes/Server Actions en un solo proyecto; protege API keys de Brevo y Gemini. |
| **Estilos y Animaciones** | **Tailwind CSS + Framer Motion** | Tematización avanzada mediante CSS variables y transiciones/microinteracciones fluidas. |
| **Estado Cliente** | **Zustand** | Ligero y consistente con el patrón ya usado en `CalendarApp`. |
| **PWA** | **Serwist / Next-PWA** | Instalable en Android, iOS y Desktop desde el navegador sin Play Store. |
| **Base de Datos y Auth** | **Supabase (PostgreSQL + Auth + RLS)** | 500 MB DB y Auth gratis; Row Level Security garantiza privacidad real por usuario. |
| **Correos** | **Brevo API** | Hasta 300 correos/día gratis sin requerir dominio propio obligatorio. |
| **Asistente IA** | **Google Gemini API** | Capa gratuita con Structured Outputs / Function Calling para parseo de lenguaje natural. |
| **Hosting y Cron** | **Vercel (Hobby) + Cron externo gratuito** | Despliegue HTTPS gratuito; cron externo (ej. cron-job.org / GitHub Actions) para recordatorios puntuales. |

---

## 3. Requisitos Funcionales

### RF-01: Autenticación, Invitación Secreta y PIN Rápido
* **Registro cerrado por código:** Para crear una cuenta nueva se requiere un **código de invitación secreto** (equivalente a una invitación de servidor de Discord) validado en el servidor.
* **Credenciales reales:** Registro e inicio de sesión con **Correo electrónico + Contraseña** (Supabase Auth).
* **Desbloqueo rápido con PIN (4 dígitos):** Una vez autenticado el dispositivo, el usuario puede configurar un PIN de 4 dígitos para desbloquear la app rápidamente en accesos posteriores.
* **Perfil:** Nombre/apodo, avatar, correo de notificaciones y preferencias de tema.

### RF-02: Módulo Académico y Grilla Semanal de 7 Días
*(Heredado y ampliado desde `CalendarApp`)*
* **Grilla de 7 días:** Lunes a Domingo (`dayOfWeek`: 1 a 7) en formato 24 horas (`HH:mm`).
* **Gestión de Ramos (`Courses`):** Nombre, color, profesor, detalles, estado archivado (`isFinished`) y bloques semanales (`Sessions` con hora inicio/fin y sala/lugar).
* **Gestión de Evaluaciones (`Evaluations`):** Título, fecha (`YYYY-MM-DD`), hora, notas, ponderación (`%`) y calificación (escala 1.0–7.0, aprobación en 4.0).
* **Simulador y Reglas de Aprobación:** Cálculo de nota de presentación, examen final (`hasExam`, `examWeight`, `examGrade`), prueba sustitutiva (`hasSubstitutive`, `substitutiveGrade`) y vista de próximos recordatorios académicos.

### RF-03: Eventos, Recordatorios Propios, Citas y Juntadas
* Creación de eventos puntuales con: título, fecha (`YYYY-MM-DD`), hora inicio/fin (o recordatorio puntual), ubicación/link, descripción y categoría (`reminder` | `hangout` | `date` | `personal`).
* **Niveles de Visibilidad (Privacidad Granular):**
  * `private` (**Solo yo**): Recordatorios propios o tareas personales. Nadie más puede verlos.
  * `shared` (**Personas específicas**): Visible únicamente para los usuarios seleccionados (ej. cita de pareja o salida entre 3 amigos).
  * `group` (**Público del grupo**): Visible para todos los miembros registrados del grupo (ej. juntada abierta en la plaza).

### RF-04: Privacidad de Horarios
* Por defecto, el horario académico/personal de cada usuario es **privado**.
* Cada usuario puede configurar quién ve su horario:
  * Nadie (solo uso personal).
  * Usuarios específicos (ej. pareja o amigos cercanos).
  * Todo el grupo.
* **Nivel de detalle compartido:** El usuario puede elegir compartir el **detalle completo** (nombres de ramos/eventos) o **solo disponibilidad** (bloques marcados únicamente como *"Ocupado"* sin revelar qué está haciendo).

### RF-05: Disponibilidad, Métricas y Recomendación de Horarios
* Cada usuario puede marcar manualmente sus **días/franjas preferidas** o indicar en qué días está más disponible para juntarse.
* **Cruce grupal de disponibilidad:** Seleccionando un subgrupo de amigos (o todo el grupo), el sistema calcula los huecos libres en común cruzando horarios ocupados + preferencias (sin exponer detalles privados de quienes comparten solo disponibilidad).
* **Métricas y Recomendaciones:** Ranking automático de los mejores días y rangos horarios de la semana (ej. *"Viernes 18:00–21:00: 11/13 amigos disponibles"*).

### RF-06: Votaciones de Fecha y Confirmación (RSVP)
* Al proponer una juntada, el organizador puede incluir **múltiples opciones de fecha/hora** para votar.
* Cada invitado puede responder con estado:
  * **Asisto / Me sirve**
  * **No puedo**
  * **Dispuesto a reagendar** (con nota opcional)
* El organizador puede cerrar la votación y fijar la fecha definitiva, notificando a los participantes.

### RF-07: Notificaciones y Recordatorios por Correo (Brevo)
* Envío de correos transaccionales vía **Brevo API** desde el backend:
  * Invitación a un evento/juntada (`shared` o `group`).
  * Aviso de nueva votación de fecha o confirmación/cambio de horario.
  * **Recordatorios automáticos:** Envío programado (ej. 24 horas antes y/o 1 hora antes) para recordatorios propios y juntadas confirmadas.
* Cada usuario puede gestionar sus preferencias de notificación por correo en su perfil.

### RF-08: Asistente IA (Lenguaje Natural)
* Chat accesible desde la app donde el usuario describe lo que necesita en lenguaje natural (ej. *"El sábado a las 17:00 quiero armar una juntada en la plaza con Diego y Vale"* o *"Recuérdame el miércoles a las 09:00 pagar la matrícula"*).
* **Flujo seguro:**
  1. El backend envía el mensaje a **Gemini API** con un esquema estructurado (fecha actual como referencia, lista de amigos/ramos disponibles).
  2. La IA devuelve una acción estructurada (`create_event`, `create_reminder`, `create_poll`, etc.).
  3. La interfaz muestra una **tarjeta de confirmación editable** para que el usuario revise y confirme antes de guardar en la base de datos.

### RF-09: Sistema Multi-Tema y Estética Profesional Animada
* Conservar los 4 temas pastel de `CalendarApp` (`pastel-green`, `pastel-yellow`, `pastel-pink`, `pastel-blue`) con soporte Claro/Oscuro.
* Agregar temas distintivos orientados a distintos gustos del grupo: **Cyberpunk**, **Steampunk**, **Tech / Terminal**, **Midnight Obsidian**, entre otros (especificados en `DesignSystem.md`).
* Diseño moderno con animaciones fluidas (Framer Motion): transiciones entre vistas, apertura de modales, estados de carga elegantes y microinteracciones responsivas en móvil y escritorio.

---

## 4. Requisitos No Funcionales

* **Seguridad y Privacidad:** Toda regla de visibilidad (`private`, `shared`, `group` y permisos de horario) debe aplicarse en base de datos mediante **Supabase RLS**, no solo ocultarse en el frontend. Ninguna API key (`BREVO_API_KEY`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) puede exponerse al cliente.
* **Diseño Mobile-First + Desktop:** Experiencia fluida como PWA en teléfonos (navegación inferior o accesible con una mano) y vista amplia de grilla semanal de 7 días en escritorio.
* **Costo $0:** Arquitectura diseñada para operar íntegramente dentro de las capas gratuitas de Vercel, Supabase, Brevo y Gemini API.

---

## 5. Roadmap de Sprints Propuesto

1. **Sprint 1 — Fundación, Auth Privado y Sistema de Temas:** Setup de Next.js + Tailwind + Framer Motion + PWA, conexión a Supabase, registro con código de invitación secreto, login, PIN de 4 dígitos y motor de temas multi-estilo.
2. **Sprint 2 — Módulo Académico y Agenda 7 Días:** Migración y mejora de la grilla de 7 días, ramos, sesiones, evaluaciones y calculadora de notas desde `CalendarApp`.
3. **Sprint 2.5 (Extra) — Exportador en `CalendarApp` e Importador en `AgendaPerla`:** Exportación a `.json` de ramos, sesiones, evaluaciones y notas desde `CalendarApp` e importador validado con vista previa en `AgendaPerla` (útil también para compartir respaldos).
4. **Sprint 3 — Eventos, Juntadas, Privacidad Granular y Horarios Compartidos:** Creación de eventos/recordatorios/citas (`private`, `shared`, `group`), permisos de visibilidad de horarios y políticas RLS.
5. **Sprint 4 — Disponibilidad Grupal, Métricas y Votaciones (RSVP):** Preferencias de días libres, algoritmo de cruce N-personas, ranking de mejores horarios y sistema de votaciones (`Asisto` / `No puedo` / `Reagendar`).
6. **Sprint 5 — Notificaciones y Recordatorios con Brevo:** Integración de Brevo API, plantillas de correo HTML limpias, preferencias de usuario y endpoint Cron para recordatorios automáticos.
7. **Sprint 6 — Asistente IA y Pulido Final:** Chat con Gemini API (Structured Outputs + tarjeta de confirmación), optimización PWA, pruebas integrales y despliegue en Vercel.

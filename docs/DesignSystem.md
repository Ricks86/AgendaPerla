# DesignSystem.md — AgendaPerla

> **Estado:** v1.0 (Aprobado para implementación)  
> **Principio rector:** Identidad adaptable sin sacrificar legibilidad. Cada usuario elige su atmósfera (10 temas en total), mientras la arquitectura de tokens CSS garantiza contraste accesible, consistencia espacial y fluidez en móvil y escritorio.

---

## 1. Arquitectura de Tokens CSS

Todos los componentes consumen variables CSS semánticas definidas en `:root` / `[data-theme="..."]` y mapeadas en `tailwind.config`. **Nunca se deben hardcodear colores de fondo o texto dentro de los componentes** (salvo los colores semánticos de estados/ramos).

### Tokens Semánticos Base
* `--bg-canvas`: Fondo principal de la aplicación.
* `--bg-surface`: Superficie de tarjetas, grilla semanal y paneles.
* `--bg-elevated`: Modales, popovers, menús desplegables y barra inferior flotante.
* `--bg-subtle`: Estados hover, filas alternas o bloques vacíos de calendario.
* `--text-primary`: Texto principal (contraste mínimo `4.5:1` sobre `--bg-surface`).
* `--text-secondary`: Subtítulos, horarios, metadatos.
* `--text-muted`: Placeholders y etiquetas terciarias.
* `--accent-primary`: Color de acción principal (botones primarios, día actual, tab activo).
* `--accent-secondary`: Acento complementario (badges, highlights, indicadores).
* `--accent-contrast`: Color de texto sobre `--accent-primary`.
* `--border-subtle`: Bordes de tarjetas y divisores de grilla.
* `--border-strong`: Bordes activos, focus o énfasis temático.
* `--shadow-card`: Sombra o brillo (`glow`) adaptativo según el tema.
* `--surface-blur`: Intensidad de `backdrop-filter` (`0px` en temas sólidos, `12px`–`16px` en glass).
* `--radius-card`: Radio principal de tarjetas (`12px`–`20px` según tema).

---

## 2. Catálogo de Temas (10 Temas)

### A. Temas Pastel Heredados (`CalendarApp`)
Mantienen soporte para modo **Claro** y **Oscuro** (`.dark`), conservando la familiaridad visual de `CalendarApp` con acabados más limpios:

| ID | Nombre | Acento Primario | Estilo de Superficie |
| :--- | :--- | :--- | :--- |
| `pastel-green` | **Verde Pastel** | `#10B981` (Esmeralda suave) | Limpio, bordes suaves, sombra difusa |
| `pastel-yellow` | **Amarillo Pastel** | `#F59E0B` (Ámbar cálido) | Limpio, tonos crema en claro / carbón cálido en oscuro |
| `pastel-pink` | **Rosa Pastel** | `#EC4899` (Rosa suave) | Limpio, acentos rosados suaves |
| `pastel-blue` | **Azul Pastel** | `#3B82F6` (Azul cielo) | Limpio, tonos fríos suaves |

### B. 6 Temas Estéticos Nuevos (Adaptativos)

| ID | Nombre | Modo Base | Paleta (`canvas` / `surface` / `accent` / `secondary`) | Personalidad de Superficie |
| :--- | :--- | :--- | :--- | :--- |
| `cyberpunk` | **Cyberpunk 2077** | Oscuro | `#090910` / `#121324` / `#00F0FF` (Cyan) / `#FF2A85` (Magenta) | Glass oscuro (`blur: 14px`), bordes con brillo neón sutil, `radius: 10px`. |
| `steampunk` | **Steampunk Brass** | Oscuro Cálido | `#1A1410` / `#261D17` / `#D49B35` (Latón) / `#9C522B` (Cobre) | Sólido texturizado cálido, bordes doble línea/latón, acentos crema `#F3E5AB`. |
| `tech-matrix` | **Tech Matrix** | Oscuro Puro | `#030805` / `#08120C` / `#00FF66` (Terminal) / `#0EA5E9` (Cyan) | HUD técnico nítido, `radius: 8px`, bordes finos `1px` luminosos, tipografía mono en horas. |
| `midnight-obsidian` | **Midnight Obsidian** | Oscuro | `#09090B` / `#131317` / `#818CF8` (Índigo) / `#38BDF8` | Minimalista premium de alto contraste, sombras sutiles, ultra legible. |
| `minimalist-paper` | **Minimalist Paper** | Claro | `#FAF8F5` / `#FFFFFF` / `#1F2937` (Tinta) / `#D97757` (Terracota) | Papel cálido mate, cero brillos, bordes `1px` `#E5E0D8`, estética editorial. |
| `sunset-synthwave` | **Sunset Synthwave** | Oscuro | `#140B29` / `#21123D` / `#FF6B4A` (Coral) / `#C026D3` (Fucsia) | Glass violáceo (`blur: 12px`), gradientes atardecer en headers y botones CTA. |

---

## 3. Tipografía y Jerarquía

* **Sans Principal (UI General):** `Plus Jakarta Sans` o `Inter` (limpia, excelente legibilidad en números y horarios).
* **Monospace (Horas, Códigos de Invitación, Notas, `tech-matrix`):** `JetBrains Mono` con `tabular-nums` obligatorio en toda hora (`08:30 - 10:00`) y calificación (`6.4`).
* **Display Opcional (Títulos en `steampunk` / `cyberpunk`):** Se aplica vía variable `--font-display` solo en encabezados principales (nunca en bloques pequeños de calendario para no perder legibilidad).

| Nivel | Tamaño (Desktop / Móvil) | Peso | Uso |
| :--- | :--- | :--- | :--- |
| `H1` | `24px` / `20px` | 700 | Título de vista / mes / semana |
| `H2` | `18px` / `16px` | 600 | Encabezados de sección o modal |
| `Body` | `14px` | 400–500 | Contenido de tarjetas, descripciones |
| `Caption / Time` | `12px` / `11px` | 500 | Horas en grilla, badges de privacidad, metadata |

---

## 4. Tokens Semánticos de Dominio (Independientes del Tema)

Para evitar confusiones visuales, los estados de privacidad, RSVP y notas mantienen iconografía + color semántico claro sobre cualquier tema:

* **Privacidad / Visibilidad:**
  * `private` (Solo yo): Candado (`Lock`) — Neutro / Gris azulado.
  * `shared` (Personas específicas): Usuarios (`Users`) — Violeta/Índigo.
  * `group` (Público del grupo): Globo/Sparkles (`Globe`) — Verde/Esmeralda.
* **Votación / RSVP:**
  * **Asisto:** `#10B981` (Verde) + Check.
  * **Dispuesto a reagendar:** `#F59E0B` (Ámbar) + Clock/Refresh.
  * **No puedo:** `#EF4444` (Rojo) + X.
* **Escala de Notas (1.0 – 7.0):**
  * `>= 4.0`: Aprobado (Verde semántico).
  * `< 4.0`: Reprobado / Alerta (Rojo semántico).

---

## 5. Layout y Navegación Responsiva

### Escritorio (`>= 1024px`)
* **Sidebar colapsable izquierda (`240px` expandida / `72px` colapsada):**
  * Logo `AgendaPerla` + selector rápido de tema.
  * Navegación principal: **Mi Semana (7 días)**, **Juntadas y Votaciones**, **Disponibilidad Grupal**, **Ramos y Notas**, **Asistente IA**.
  * Footer de sidebar: Avatar, estado de sesión/PIN y **Ajustes de Privacidad**.
* **Área principal:** Grilla semanal de **7 columnas (Lun–Dom)** con eje horario lateral (`07:00` a `23:59` o dinámico) y línea de hora actual animada.

### Móvil (`< 1024px`, PWA Mobile-First)
* **Vista de calendario móvil:** Selector horizontal de los 7 días de la semana + vista diaria detallada (con toggle opcional a vista semanal compacta).
* **Bottom Navigation Bar fija** (altura `64px` + `env(safe-area-inset-bottom)`):
  1. `Agenda` (Mi Semana)
  2. `Grupo` (Juntadas + Disponibilidad)
  3. **Botón Central `+` (FAB elevado):** Abre menú rápido animado (*Crear Evento/Juntada*, *Recordatorio*, *Pedir a la IA*).
  4. `Académico` (Ramos y Notas)
  5. `Perfil` (Temas, Privacidad, PIN)

---

## 6. Estándar de Animaciones (Framer Motion — Nivel Equilibrado)

Todas las animaciones deben sentirse ágiles (`150ms`–`300ms`) y respetar `prefers-reduced-motion: reduce`:

* **Transición de vistas / tabs:** `opacity: 0 -> 1` + `y: 8px -> 0` (`duration: 0.2, ease: "easeOut"`).
* **Modales y Drawers:** Física `spring` (`stiffness: 380, damping: 30`) desde abajo en móvil (*Bottom Sheet*) y escala sutil (`0.96 -> 1`) centrada en escritorio.
* **Tarjetas interactivas (eventos, ramos, votaciones):** `whileHover={{ y: -2 }}` en desktop y `whileTap={{ scale: 0.98 }}` en móvil.
* **Skeletons de carga:** Shimmer sutil adaptado a `--bg-subtle` mientras cargan datos de Supabase (nunca pantallas en blanco).
* **Cambio de tema:** Transición suave de `background-color` y `border-color` (`200ms`) para que probar temas en vivo sea una experiencia visual satisfactoria.

---

## 7. Reglas de Accesibilidad y Calidad UI

1. **Contraste:** Todo texto sobre tarjetas debe cumplir WCAG AA (`>= 4.5:1`), especialmente en `cyberpunk` y `sunset-synthwave` donde hay fondos oscuros y colores neón.
2. **Focus visible:** Todos los elementos interactivos tienen `focus-visible:ring-2` usando `--accent-primary`.
3. **Áreas táctiles:** Botones en móvil mínimo `44x44px`.
4. **Modo reducido de movimiento:** Envolver la app en `<MotionConfig reducedMotion="user">`.

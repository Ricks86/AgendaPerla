export const BASE_HOUR = 7; // 07:00
export const END_HOUR = 23; // 23:00
export const HOUR_HEIGHT = 60; // Píxeles por cada bloque de 60 minutos

export interface BlockPosition {
  top: string;
  height: string;
  topNum: number;
  heightNum: number;
}

export interface DayInfo {
  day: number; // 1 = Lunes ... 7 = Domingo
  name: string;
  short: string;
}

export const DAYS_OF_WEEK: DayInfo[] = [
  { day: 1, name: "Lunes", short: "Lun" },
  { day: 2, name: "Martes", short: "Mar" },
  { day: 3, name: "Miércoles", short: "Mié" },
  { day: 4, name: "Jueves", short: "Jue" },
  { day: 5, name: "Viernes", short: "Vie" },
  { day: 6, name: "Sábado", short: "Sáb" },
  { day: 7, name: "Domingo", short: "Dom" },
];

/**
 * Normaliza un string de hora desde Postgres ("08:30:00" o "08:30") a "HH:mm".
 */
export function stripSeconds(timeStr: string | null | undefined): string {
  if (!timeStr) return "08:30";
  const parts = timeStr.split(":");
  const h = (parts[0] ?? "08").padStart(2, "0");
  const m = (parts[1] ?? "30").padStart(2, "0");
  return `${h}:${m}`;
}

export function timeToMinutes(timeStr: string): number {
  if (!timeStr || typeof timeStr !== "string") return 0;
  const [hours, minutes] = timeStr.split(":").map((val) => parseInt(val, 10));
  return (hours || 0) * 60 + (minutes || 0);
}

export function minutesToTime(minutes: number): string {
  const safeMinutes = Math.max(0, minutes);
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

export function formatDuration(startTime: string, endTime: string): string {
  const diff = Math.max(0, timeToMinutes(endTime) - timeToMinutes(startTime));
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function calculateBlockPosition(
  startTime: string,
  endTime: string,
  baseHour: number = BASE_HOUR,
  hourHeight: number = HOUR_HEIGHT
): BlockPosition {
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);
  const baseMin = baseHour * 60;

  const pixelsPerMinute = hourHeight / 60;

  const topMinutes = Math.max(0, startMin - baseMin);
  const durationMinutes = Math.max(20, endMin - startMin);

  const topNum = topMinutes * pixelsPerMinute;
  const heightNum = durationMinutes * pixelsPerMinute;

  return {
    top: `${topNum}px`,
    height: `${heightNum}px`,
    topNum,
    heightNum,
  };
}

export function getHourLabels(
  baseHour: number = BASE_HOUR,
  endHour: number = END_HOUR
): string[] {
  const hours: string[] = [];
  for (let h = baseHour; h <= endHour; h++) {
    hours.push(`${h.toString().padStart(2, "0")}:00`);
  }
  return hours;
}

/**
 * Retorna el día ISO de la semana (1 = Lunes ... 7 = Domingo) para hoy o para YYYY-MM-DD.
 */
export function getTodayIsoDay(): number {
  const jsDay = new Date().getDay();
  return jsDay === 0 ? 7 : jsDay;
}

export function getDayOfWeekFromDate(dateStr: string): number {
  if (!dateStr) return 0;
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const jsDay = date.getDay();
  return jsDay === 0 ? 7 : jsDay;
}

/**
 * Verifica si una evaluación está vigente en la ventana de los próximos 7 días a partir de hoy:
 * - Descarta fechas pasadas (anteriores a hoy).
 * - Si es hoy, descarta la evaluación si ya pasaron más de 30 minutos desde su hora programada.
 * - Si ya tiene nota ingresada (grade !== null), se considera rendida y se omite.
 */
export function isDateInUpcomingWeek(
  dateStr: string,
  timeStr?: string,
  grade?: number | null
): boolean {
  if (!dateStr) return false;

  if (grade !== null && grade !== undefined && !Number.isNaN(grade)) {
    return false;
  }

  const now = new Date();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0 || diffDays > 7) {
    return false;
  }

  if (diffDays === 0) {
    let evalHours = 8;
    let evalMinutes = 30;
    if (timeStr) {
      const [h, min] = timeStr.split(":").map(Number);
      if (!Number.isNaN(h)) evalHours = h;
      if (!Number.isNaN(min)) evalMinutes = min;
    }

    const scheduledDateTime = new Date(y, m - 1, d, evalHours, evalMinutes, 0, 0);
    const expiryDateTime = new Date(scheduledDateTime.getTime() + 30 * 60 * 1000);

    if (now.getTime() > expiryDateTime.getTime()) {
      return false;
    }
  }

  return true;
}

export function toIsoDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Retorna el Lunes de la semana actual + weekOffset (0 = esta semana, -1 = anterior, +1 = siguiente).
 */
export function getWeekStartMonday(weekOffset: number = 0): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const jsDay = now.getDay();
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diffToMonday + weekOffset * 7);
  return monday;
}

export function getWeekDates(monday: Date): { day: number; dateStr: string; dayNum: number; monthShort: string }[] {
  const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return {
      day: i + 1,
      dateStr: toIsoDateString(d),
      dayNum: d.getDate(),
      monthShort: months[d.getMonth()],
    };
  });
}

export function formatWeekRangeLabel(monday: Date): string {
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  const m1 = months[monday.getMonth()];
  const m2 = months[sunday.getMonth()];
  if (m1 === m2) {
    return `${monday.getDate()} – ${sunday.getDate()} ${m1}`;
  }
  return `${monday.getDate()} ${m1} – ${sunday.getDate()} ${m2}`;
}

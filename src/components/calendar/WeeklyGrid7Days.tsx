"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  MapPin,
  Clock,
  Plus,
  AlertCircle,
  BookOpen,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
  Lock,
  Users,
  Globe,
} from "lucide-react";
import type {
  CalendarEvent,
  Course,
  CourseSession,
  Evaluation,
  EventVisibility,
} from "@/types";
import {
  DAYS_OF_WEEK,
  BASE_HOUR,
  END_HOUR,
  HOUR_HEIGHT,
  getHourLabels,
  calculateBlockPosition,
  getTodayIsoDay,
  getDayOfWeekFromDate,
  isDateInUpcomingWeek,
  formatDuration,
  getWeekStartMonday,
  getWeekDates,
  formatWeekRangeLabel,
  minutesToTime,
  timeToMinutes,
} from "@/utils/timeUtils";

interface WeeklyGrid7DaysProps {
  courses: Course[];
  evaluations: Evaluation[];
  events?: CalendarEvent[];
  onEditCourse: (course: Course) => void;
  onEditEvent?: (event: CalendarEvent) => void;
  onAddCourse?: () => void;
  onAddEvent?: () => void;
}

interface EnrichedSession {
  course: Course;
  session: CourseSession;
  hasUpcomingEvaluation: boolean;
  evaluationTitle?: string;
}

function VisibilityBadge({ visibility }: { visibility: EventVisibility }) {
  if (visibility === "private") {
    return (
      <span title="Privado (Solo yo)" className="shrink-0 text-slate-400">
        <Lock className="h-3 w-3" aria-hidden="true" />
      </span>
    );
  }
  if (visibility === "shared") {
    return (
      <span title="Compartido (Invitados)" className="shrink-0 text-violet-400">
        <Users className="h-3 w-3" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span title="Público del grupo" className="shrink-0 text-emerald-400">
      <Globe className="h-3 w-3" aria-hidden="true" />
    </span>
  );
}

const EVENT_ACCENT_BY_CATEGORY: Record<CalendarEvent["category"], string> = {
  personal: "#6366F1",
  reminder: "#F59E0B",
  hangout: "#10B981",
  date: "#EC4899",
};

export const WeeklyGrid7Days: React.FC<WeeklyGrid7DaysProps> = ({
  courses,
  evaluations,
  events = [],
  onEditCourse,
  onEditEvent,
  onAddCourse,
  onAddEvent,
}) => {
  const todayIsoDay = getTodayIsoDay();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedMobileDay, setSelectedMobileDay] = useState<number>(todayIsoDay);
  const [mobileViewMode, setMobileViewMode] = useState<"day" | "week">("day");

  const weekMonday = useMemo(() => getWeekStartMonday(weekOffset), [weekOffset]);
  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday]);
  const weekRangeLabel = useMemo(
    () => formatWeekRangeLabel(weekMonday),
    [weekMonday]
  );

  const hourLabels = useMemo(() => getHourLabels(BASE_HOUR, END_HOUR), []);
  const totalGridHeight = (END_HOUR - BASE_HOUR + 1) * HOUR_HEIGHT;

  const activeCourses = useMemo(
    () => courses.filter((c) => !c.isFinished),
    [courses]
  );

  const sessionsByDay = useMemo(() => {
    const map: Record<number, EnrichedSession[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
    };

    activeCourses.forEach((course) => {
      (course.sessions || []).forEach((session) => {
        if (session.dayOfWeek >= 1 && session.dayOfWeek <= 7) {
          const matchingEval = evaluations.find(
            (ev) =>
              ev.courseId === course.id &&
              isDateInUpcomingWeek(ev.date, ev.time, ev.grade) &&
              getDayOfWeekFromDate(ev.date) === session.dayOfWeek
          );

          map[session.dayOfWeek].push({
            course,
            session,
            hasUpcomingEvaluation: Boolean(matchingEval),
            evaluationTitle: matchingEval?.title,
          });
        }
      });
    });

    Object.values(map).forEach((list) =>
      list.sort((a, b) =>
        a.session.startTime.localeCompare(b.session.startTime)
      )
    );

    return map;
  }, [activeCourses, evaluations]);

  const eventsByDay = useMemo(() => {
    const map: Record<number, CalendarEvent[]> = {
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
      7: [],
    };
    const dateToDay = new Map(weekDates.map((wd) => [wd.dateStr, wd.day]));

    events.forEach((ev) => {
      if (!ev.eventDate) return;
      const dayNum = dateToDay.get(ev.eventDate);
      if (dayNum) {
        map[dayNum].push(ev);
      }
    });

    Object.values(map).forEach((list) =>
      list.sort((a, b) => a.startTime.localeCompare(b.startTime))
    );

    return map;
  }, [events, weekDates]);

  const currentTimeIndicator = useMemo(() => {
    if (weekOffset !== 0) return null;
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const baseMinutes = BASE_HOUR * 60;
    const endMinutes = (END_HOUR + 1) * 60;

    if (currentMinutes < baseMinutes || currentMinutes > endMinutes) {
      return null;
    }

    const topPosition = ((currentMinutes - baseMinutes) / 60) * HOUR_HEIGHT;
    return {
      day: todayIsoDay,
      topPx: `${topPosition}px`,
    };
  }, [todayIsoDay, weekOffset]);

  const hasAnyContent = activeCourses.length > 0 || events.length > 0;

  if (!hasAnyContent) {
    return (
      <div className="theme-surface flex min-h-[340px] flex-col items-center justify-center space-y-4 p-6 text-center sm:p-10">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-accent/15 text-accent">
          <BookOpen className="h-8 w-8" aria-hidden="true" />
        </div>
        <div className="max-w-sm space-y-1.5">
          <h3 className="text-base font-bold text-primary">
            Tu semana está libre por ahora
          </h3>
          <p className="text-xs leading-relaxed text-secondary">
            Agrega tu primer ramo o crea un evento/recordatorio para organizar tu
            semana de 7 días.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {onAddCourse && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onAddCourse}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Crear Ramo</span>
            </motion.button>
          )}
          {onAddEvent && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onAddEvent}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-xs font-semibold text-primary hover:bg-subtle"
            >
              <Plus className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Nuevo Evento</span>
            </motion.button>
          )}
        </div>
      </div>
    );
  }

  const renderDesktopOrCompactGrid = (compact = false) => (
    <div className="theme-surface flex flex-col overflow-hidden">
      <div className="overflow-x-auto overflow-y-auto overscroll-contain">
        <div className={compact ? "min-w-[780px]" : "min-w-[880px]"}>
          {/* Header Días (Lun-Dom) */}
          <div className="sticky top-0 z-20 flex border-b border-border-subtle bg-surface/95 backdrop-blur-md">
            <div className="w-16 shrink-0 border-r border-border-subtle p-3 text-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Hora
              </span>
            </div>

            <div className="grid flex-1 grid-cols-7 divide-x divide-border-subtle">
              {DAYS_OF_WEEK.map((day, idx) => {
                const wd = weekDates[idx];
                const isToday = weekOffset === 0 && todayIsoDay === day.day;
                const count =
                  sessionsByDay[day.day].length + eventsByDay[day.day].length;
                return (
                  <div
                    key={day.day}
                    className={`p-2.5 text-center transition-colors ${
                      isToday ? "bg-accent/10" : ""
                    }`}
                  >
                    <span
                      className={`block text-xs font-bold uppercase tracking-wide ${
                        isToday ? "text-accent" : "text-primary"
                      }`}
                    >
                      {compact ? day.short : day.name} {wd.dayNum}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-muted">
                      {count} {count === 1 ? "item" : "items"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cuerpo de la grilla */}
          <div
            className="relative flex"
            style={{ height: `${totalGridHeight}px` }}
          >
            {/* Eje horario */}
            <div className="relative w-16 shrink-0 border-r border-border-subtle bg-subtle/25">
              {hourLabels.map((hourStr, idx) => (
                <div
                  key={hourStr}
                  className="absolute inset-x-0 flex items-start justify-center font-mono text-[10px] font-medium tabular-nums text-muted"
                  style={{
                    top: `${idx * HOUR_HEIGHT}px`,
                    height: `${HOUR_HEIGHT}px`,
                  }}
                >
                  <span className="-translate-y-2 rounded bg-surface px-1.5 py-0.5">
                    {hourStr}
                  </span>
                </div>
              ))}
            </div>

            {/* 7 Columnas */}
            <div className="relative grid flex-1 grid-cols-7 divide-x divide-border-subtle">
              <div className="pointer-events-none absolute inset-0">
                {hourLabels.map((hourStr, idx) => (
                  <div
                    key={`line-${hourStr}`}
                    className="absolute inset-x-0 border-t border-border-subtle/50"
                    style={{ top: `${idx * HOUR_HEIGHT}px` }}
                  />
                ))}
              </div>

              {DAYS_OF_WEEK.map((day) => {
                const daySessions = sessionsByDay[day.day];
                const dayEvents = eventsByDay[day.day];
                const isToday = weekOffset === 0 && todayIsoDay === day.day;

                return (
                  <div
                    key={day.day}
                    className={`relative h-full ${
                      isToday ? "bg-accent/[0.03]" : ""
                    }`}
                  >
                    {currentTimeIndicator &&
                      currentTimeIndicator.day === day.day && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                          style={{ top: currentTimeIndicator.topPx }}
                        >
                          <motion.span
                            animate={{ scale: [1, 1.25, 1] }}
                            transition={{ repeat: Infinity, duration: 2.2 }}
                            className="-ml-1.5 h-3 w-3 rounded-full bg-accent shadow-sm"
                          />
                          <div className="h-[2px] flex-1 bg-accent/85" />
                        </motion.div>
                      )}

                    {/* Bloques académicos */}
                    {daySessions.map(
                      ({
                        course,
                        session,
                        hasUpcomingEvaluation,
                        evaluationTitle,
                      }) => {
                        const pos = calculateBlockPosition(
                          session.startTime,
                          session.endTime,
                          BASE_HOUR,
                          HOUR_HEIGHT
                        );
                        const isCompactBlock = pos.heightNum < 54;

                        return (
                          <motion.button
                            key={session.id}
                            type="button"
                            onClick={() => onEditCourse(course)}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            title={`${course.name} (${session.startTime} - ${session.endTime})`}
                            className="group absolute inset-x-1 z-10 flex flex-col justify-between overflow-hidden rounded-xl border border-border-subtle bg-surface/95 p-2 text-left shadow-xs backdrop-blur-xs transition-shadow hover:border-border-strong hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent"
                            style={{
                              top: pos.top,
                              height: pos.height,
                              borderLeftWidth: "4px",
                              borderLeftColor: course.color,
                            }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-start justify-between gap-1">
                                <p className="truncate text-xs font-bold leading-tight text-primary">
                                  {course.name}
                                </p>
                                {hasUpcomingEvaluation && (
                                  <span
                                    title={
                                      evaluationTitle
                                        ? `Evaluación próxima: ${evaluationTitle}`
                                        : "Evaluación próxima"
                                    }
                                    className="shrink-0 text-amber-500"
                                  >
                                    <AlertCircle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </span>
                                )}
                              </div>

                              {!isCompactBlock && (
                                <p className="font-time mt-0.5 flex items-center gap-1 text-[10px] font-medium tabular-nums text-secondary">
                                  <Clock
                                    className="h-2.5 w-2.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {session.startTime}–{session.endTime}
                                  </span>
                                </p>
                              )}
                            </div>

                            {!isCompactBlock && session.room && (
                              <p className="mt-1 flex items-center gap-1 truncate text-[10px] text-muted">
                                <MapPin
                                  className="h-2.5 w-2.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">{session.room}</span>
                              </p>
                            )}
                          </motion.button>
                        );
                      }
                    )}

                    {/* Bloques de Eventos Puntuales */}
                    {dayEvents.map((ev) => {
                      const effectiveEnd =
                        ev.endTime ??
                        minutesToTime(timeToMinutes(ev.startTime) + 45);
                      const pos = calculateBlockPosition(
                        ev.startTime,
                        effectiveEnd,
                        BASE_HOUR,
                        HOUR_HEIGHT
                      );
                      const isCompactBlock = pos.heightNum < 50;
                      const accent = EVENT_ACCENT_BY_CATEGORY[ev.category];

                      return (
                        <motion.button
                          key={ev.id}
                          type="button"
                          onClick={() => onEditEvent?.(ev)}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          title={`${ev.title} (${ev.startTime})`}
                          className="group absolute inset-x-1 z-10 flex flex-col justify-between overflow-hidden rounded-xl border border-dashed border-border-strong/60 bg-elevated/95 p-2 text-left shadow-xs backdrop-blur-xs transition-shadow hover:border-border-strong hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent"
                          style={{
                            top: pos.top,
                            height: pos.height,
                            borderLeftStyle: "solid",
                            borderLeftWidth: "4px",
                            borderLeftColor: accent,
                          }}
                        >
                          <div className="min-w-0">
                            <div className="flex items-start justify-between gap-1">
                              <p className="truncate text-xs font-bold leading-tight text-primary">
                                {ev.title}
                              </p>
                              <VisibilityBadge visibility={ev.visibility} />
                            </div>
                            {!isCompactBlock && (
                              <p className="font-time mt-0.5 flex items-center gap-1 text-[10px] font-medium tabular-nums text-secondary">
                                <Clock
                                  className="h-2.5 w-2.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {ev.startTime}
                                  {ev.endTime ? `–${ev.endTime}` : ""}
                                </span>
                              </p>
                            )}
                          </div>
                          {!isCompactBlock && ev.location && (
                            <p className="mt-1 flex items-center gap-1 truncate text-[10px] text-muted">
                              <MapPin
                                className="h-2.5 w-2.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{ev.location}</span>
                            </p>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const selectedDayInfo =
    DAYS_OF_WEEK.find((d) => d.day === selectedMobileDay) ?? DAYS_OF_WEEK[0];
  const selectedWeekDate = weekDates[selectedMobileDay - 1];
  const mobileDaySessions = sessionsByDay[selectedMobileDay] ?? [];
  const mobileDayEvents = eventsByDay[selectedMobileDay] ?? [];

  return (
    <div className="space-y-4">
      {/* Navegación de semana */}
      <div className="theme-surface flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w - 1)}
            aria-label="Semana anterior"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle hover:text-primary"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setWeekOffset(0);
              setSelectedMobileDay(todayIsoDay);
            }}
            className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
              weekOffset === 0
                ? "border-border-strong bg-accent/15 text-accent"
                : "border-border-subtle bg-subtle/40 text-primary hover:bg-subtle"
            }`}
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setWeekOffset((w) => w + 1)}
            aria-label="Semana siguiente"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle hover:text-primary"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="font-mono text-xs font-semibold tabular-nums text-primary">
          {weekRangeLabel}
          {weekOffset === 0 ? " · Esta semana" : ""}
        </p>
      </div>

      {/* Móvil (< 1024px) */}
      <div className="space-y-3 lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-secondary">
            {mobileViewMode === "day"
              ? `${selectedDayInfo.name} ${selectedWeekDate?.dayNum ?? ""} · ${
                  mobileDaySessions.length + mobileDayEvents.length
                } items`
              : "Vista semanal compacta (7 días)"}
          </p>

          <button
            type="button"
            onClick={() =>
              setMobileViewMode((prev) => (prev === "day" ? "week" : "day"))
            }
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-subtle"
          >
            {mobileViewMode === "day" ? (
              <>
                <LayoutGrid className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Semana</span>
              </>
            ) : (
              <>
                <List className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Por día</span>
              </>
            )}
          </button>
        </div>

        {mobileViewMode === "day" ? (
          <>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS_OF_WEEK.map((day, idx) => {
                const wd = weekDates[idx];
                const selected = selectedMobileDay === day.day;
                const isToday = weekOffset === 0 && todayIsoDay === day.day;
                const count =
                  sessionsByDay[day.day].length + eventsByDay[day.day].length;

                return (
                  <button
                    key={day.day}
                    type="button"
                    onClick={() => setSelectedMobileDay(day.day)}
                    className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl border px-1 py-2 transition-colors ${
                      selected
                        ? "border-border-strong bg-accent text-accent-contrast shadow-sm"
                        : isToday
                          ? "border-border-strong/50 bg-accent/10 text-accent"
                          : "border-border-subtle bg-surface text-secondary hover:bg-subtle"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase">
                      {day.short}
                    </span>
                    <span className="font-mono text-xs font-bold tabular-nums">
                      {wd.dayNum}
                    </span>
                    <span
                      className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                        count > 0
                          ? selected
                            ? "bg-accent-contrast"
                            : "bg-accent"
                          : "bg-transparent"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {mobileDaySessions.length === 0 && mobileDayEvents.length === 0 ? (
              <div className="theme-surface p-6 text-center text-xs text-muted">
                Sin clases ni eventos el {selectedDayInfo.name}.
              </div>
            ) : (
              <div className="space-y-2.5">
                {mobileDayEvents.map((ev) => (
                  <motion.button
                    key={ev.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onEditEvent?.(ev)}
                    className="theme-surface flex w-full items-center justify-between gap-3 p-4 text-left"
                    style={{
                      borderLeftWidth: "5px",
                      borderLeftColor: EVENT_ACCENT_BY_CATEGORY[ev.category],
                    }}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-primary">
                          {ev.title}
                        </h3>
                        <VisibilityBadge visibility={ev.visibility} />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-secondary">
                        <span className="font-time inline-flex items-center gap-1 font-mono font-medium tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                          {ev.startTime}
                          {ev.endTime ? ` – ${ev.endTime}` : ""}
                        </span>
                        {ev.location && (
                          <span className="inline-flex items-center gap-1 text-muted">
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            {ev.location}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.button>
                ))}

                {mobileDaySessions.map(
                  ({ course, session, hasUpcomingEvaluation, evaluationTitle }) => (
                    <motion.button
                      key={session.id}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => onEditCourse(course)}
                      className="theme-surface flex w-full items-center justify-between gap-3 p-4 text-left"
                      style={{
                        borderLeftWidth: "5px",
                        borderLeftColor: course.color,
                      }}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-sm font-bold text-primary">
                            {course.name}
                          </h3>
                          {hasUpcomingEvaluation && (
                            <span
                              title={evaluationTitle}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-500"
                            >
                              <AlertCircle className="h-3 w-3" aria-hidden="true" />
                              <span>Prueba</span>
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-secondary">
                          <span className="font-time inline-flex items-center gap-1 font-mono font-medium tabular-nums">
                            <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                            {session.startTime} – {session.endTime}
                          </span>
                          <span className="text-[11px] text-muted">
                            ({formatDuration(session.startTime, session.endTime)})
                          </span>
                          {session.room && (
                            <span className="inline-flex items-center gap-1 text-muted">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {session.room}
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.button>
                  )
                )}
              </div>
            )}
          </>
        ) : (
          renderDesktopOrCompactGrid(true)
        )}
      </div>

      {/* Desktop (>= 1024px) */}
      <div className="hidden lg:block">{renderDesktopOrCompactGrid(false)}</div>
    </div>
  );
};

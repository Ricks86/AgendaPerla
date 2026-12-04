"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Clock, GraduationCap, Users, ArrowUpRight } from "lucide-react";
import type { CalendarEvent, Course, Evaluation } from "@/types";
import {
  getTodayIsoDay,
  isDateInUpcomingWeek,
  toIsoDateString,
} from "@/utils/timeUtils";

interface MyWeekBentoSummaryProps {
  courses: Course[];
  evaluations: Evaluation[];
  events: CalendarEvent[];
}

function SpotlightCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  return (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18 }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      }}
      onMouseLeave={() => setPos(null)}
      className={`theme-surface relative overflow-hidden p-4 ${className}`}
    >
      {pos && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15 transition-opacity duration-200"
          style={{
            background: `radial-gradient(240px circle at ${pos.x}px ${pos.y}px, var(--accent-primary), transparent 70%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

export const MyWeekBentoSummary: React.FC<MyWeekBentoSummaryProps> = ({
  courses,
  evaluations,
  events,
}) => {
  const todayIsoDay = getTodayIsoDay();
  const todayDateStr = useMemo(() => toIsoDateString(new Date()), []);

  const todaySummary = useMemo(() => {
    const activeCourses = courses.filter((c) => !c.isFinished);
    const todayClasses = activeCourses.flatMap((c) =>
      c.sessions
        .filter((s) => s.dayOfWeek === todayIsoDay)
        .map((s) => ({ title: c.name, time: s.startTime, room: s.room }))
    );
    const todayEvents = events
      .filter((e) => e.eventDate === todayDateStr)
      .map((e) => ({ title: e.title, time: e.startTime, room: e.location }));

    const combined = [...todayClasses, ...todayEvents].sort((a, b) =>
      a.time.localeCompare(b.time)
    );
    return {
      count: combined.length,
      nextItem: combined[0] ?? null,
    };
  }, [courses, events, todayDateStr, todayIsoDay]);

  const nextEval = useMemo(() => {
    const upcoming = evaluations
      .filter((ev) => {
        const course = courses.find((c) => c.id === ev.courseId);
        return (
          !course?.isFinished &&
          isDateInUpcomingWeek(ev.date, ev.time, ev.grade)
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    if (upcoming.length === 0) return null;
    const ev = upcoming[0];
    const course = courses.find((c) => c.id === ev.courseId);
    return { ev, courseName: course?.name ?? "Ramo" };
  }, [courses, evaluations]);

  const nextGroupItem = useMemo(() => {
    const groupItems = events
      .filter(
        (ev) =>
          (ev.visibility === "group" || ev.visibility === "shared") &&
          (ev.status === "draft_poll" ||
            (ev.eventDate && ev.eventDate >= todayDateStr))
      )
      .sort((a, b) => (a.eventDate ?? "9999").localeCompare(b.eventDate ?? "9999"));
    return groupItems[0] ?? null;
  }, [events, todayDateStr]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <SpotlightCard>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Hoy en tu horario
          </span>
          <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        {todaySummary.nextItem ? (
          <>
            <p className="mt-2 truncate text-sm font-bold text-primary">
              {todaySummary.nextItem.title}
            </p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-secondary">
              {todaySummary.nextItem.time} · {todaySummary.count}{" "}
              {todaySummary.count === 1 ? "actividad" : "actividades"} hoy
            </p>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm font-bold text-primary">Día despejado</p>
            <p className="mt-0.5 text-xs text-muted">
              Sin clases ni eventos para hoy
            </p>
          </>
        )}
      </SpotlightCard>

      <SpotlightCard>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Próxima evaluación
          </span>
          <GraduationCap className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        {nextEval ? (
          <Link href="/academic" className="group block">
            <p className="mt-2 flex items-center justify-between gap-1 truncate text-sm font-bold text-primary group-hover:text-accent">
              <span className="truncate">{nextEval.ev.title}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </p>
            <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-secondary">
              {nextEval.ev.date} · {nextEval.courseName}
            </p>
          </Link>
        ) : (
          <>
            <p className="mt-2 text-sm font-bold text-primary">Sin pruebas</p>
            <p className="mt-0.5 text-xs text-muted">
              Próximos 7 días despejados
            </p>
          </>
        )}
      </SpotlightCard>

      <SpotlightCard>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Próxima juntada
          </span>
          <Users className="h-4 w-4 text-accent" aria-hidden="true" />
        </div>
        {nextGroupItem ? (
          <Link href="/group" className="group block">
            <p className="mt-2 flex items-center justify-between gap-1 truncate text-sm font-bold text-primary group-hover:text-accent">
              <span className="truncate">{nextGroupItem.title}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </p>
            <p className="mt-0.5 truncate font-mono text-xs tabular-nums text-secondary">
              {nextGroupItem.status === "draft_poll"
                ? "Votación de fecha abierta"
                : `${nextGroupItem.eventDate ?? ""} · ${nextGroupItem.startTime}`}
            </p>
          </Link>
        ) : (
          <Link href="/group" className="group block">
            <p className="mt-2 flex items-center justify-between gap-1 text-sm font-bold text-primary group-hover:text-accent">
              <span>Sin juntadas aún</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Explorar disponibilidad grupal
            </p>
          </Link>
        )}
      </SpotlightCard>
    </div>
  );
};

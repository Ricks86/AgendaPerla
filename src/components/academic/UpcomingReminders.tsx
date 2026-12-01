"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  Plus,
  BellRing,
  FileText,
  ChevronDown,
} from "lucide-react";
import type { Course, Evaluation } from "@/types";
import { isDateInUpcomingWeek } from "@/utils/timeUtils";

interface UpcomingRemindersProps {
  courses: Course[];
  evaluations: Evaluation[];
  onAddEvaluation?: () => void;
  onEditEvaluation?: (ev: Evaluation) => void;
}

interface EnrichedEvaluation {
  evaluation: Evaluation;
  courseName: string;
  courseColor: string;
  diffDays: number;
  formattedDate: string;
}

const DAY_NAMES = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const MONTH_NAMES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

export const UpcomingReminders: React.FC<UpcomingRemindersProps> = ({
  courses,
  evaluations,
  onAddEvaluation,
  onEditEvaluation,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const upcomingList: EnrichedEvaluation[] = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const result: EnrichedEvaluation[] = [];

    evaluations.forEach((ev) => {
      if (!isDateInUpcomingWeek(ev.date, ev.time, ev.grade)) return;
      const course = courses.find((c) => c.id === ev.courseId);
      if (course?.isFinished) return;

      const [year, month, day] = ev.date.split("-").map(Number);
      const evDate = new Date(year, month - 1, day);
      evDate.setHours(0, 0, 0, 0);
      const diffDays = Math.round(
        (evDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );

      result.push({
        evaluation: ev,
        courseName: course?.name || "Ramo",
        courseColor: course?.color || "#10B981",
        diffDays,
        formattedDate: `${DAY_NAMES[evDate.getDay()]} ${day} ${
          MONTH_NAMES[month - 1]
        }`,
      });
    });

    result.sort((a, b) => a.diffDays - b.diffDays);
    return result;
  }, [evaluations, courses]);

  const getBadgeStyle = (diffDays: number) => {
    if (diffDays === 0) {
      return {
        text: "¡Hoy!",
        className: "bg-red-500 text-white font-bold",
      };
    }
    if (diffDays === 1) {
      return {
        text: "Mañana",
        className: "bg-amber-500 text-white font-bold",
      };
    }
    return {
      text: `En ${diffDays} días`,
      className:
        "bg-accent/15 text-accent font-semibold border border-border-strong/30",
    };
  };

  return (
    <section className="theme-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          className="flex min-w-0 items-center gap-2.5 text-left transition-opacity hover:opacity-85"
          aria-expanded={!isCollapsed}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <BellRing className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-sm font-bold text-primary">
              Próximas Evaluaciones (7 días)
            </h2>
            {upcomingList.length > 0 && (
              <span className="rounded-full border border-red-500/25 bg-red-500/10 px-2 py-0.5 text-[11px] font-bold text-red-500">
                {upcomingList.length}
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-muted transition-transform duration-200 ${
                isCollapsed ? "-rotate-90" : ""
              }`}
              aria-hidden="true"
            />
          </div>
        </button>

        {onAddEvaluation && (
          <button
            type="button"
            onClick={onAddEvaluation}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/25"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Añadir Evaluación</span>
            <span className="sm:hidden">Añadir</span>
          </button>
        )}
      </div>

      {!isCollapsed && (
        <div className="mt-3.5">
          {upcomingList.length === 0 ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border-subtle bg-subtle/30 px-4 py-3 text-xs text-muted">
              <Calendar className="h-4 w-4 text-accent/70" aria-hidden="true" />
              <span>¡Sin evaluaciones pendientes en los próximos 7 días!</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingList.map((item) => {
                const badge = getBadgeStyle(item.diffDays);
                return (
                  <motion.button
                    key={item.evaluation.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onEditEvaluation?.(item.evaluation)}
                    className="flex flex-col justify-between rounded-xl border border-border-subtle bg-subtle/40 p-3 text-left transition-colors hover:border-border-strong/60 hover:bg-subtle/70"
                    style={{
                      borderLeftWidth: "4px",
                      borderLeftColor: item.courseColor,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-primary">
                          {item.evaluation.title}
                        </p>
                        <p className="truncate text-[11px] font-medium text-secondary">
                          {item.courseName}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] ${badge.className}`}
                      >
                        {badge.text}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" aria-hidden="true" />
                        {item.formattedDate}
                      </span>
                      <span className="font-time inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {item.evaluation.time}
                      </span>
                      <span className="font-mono font-semibold text-secondary">
                        {item.evaluation.weight}%
                      </span>
                    </div>

                    {item.evaluation.notes && (
                      <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] text-muted">
                        <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.evaluation.notes}</span>
                      </p>
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  GraduationCap,
  Plus,
  Award,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Trash2,
  Calendar,
  ChevronDown,
  ChevronsUpDown,
  Archive,
  ShieldAlert,
} from "lucide-react";
import type { Course, Evaluation } from "@/types";
import {
  getCourseAcademicSummary,
  parseChileanGrade,
} from "@/utils/gradeUtils";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { toast } from "@/store/useToastStore";

interface GradesGuideViewProps {
  userId: string;
  courses: Course[];
  evaluations: Evaluation[];
  onAddCourse: () => void;
  onAddEvaluation: (defaultCourseId?: string) => void;
  onEditCourse: (course: Course) => void;
  onEditEvaluation: (evaluation: Evaluation) => void;
  onUpdateEvaluationLocal: (updated: Evaluation) => void;
  onDeleteEvaluationLocal: (evaluationId: string) => void;
  onUpdateCourseLocal: (updated: Course) => void;
}

export const GradesGuideView: React.FC<GradesGuideViewProps> = ({
  userId,
  courses,
  evaluations,
  onAddCourse,
  onAddEvaluation,
  onEditCourse,
  onEditEvaluation,
  onUpdateEvaluationLocal,
  onDeleteEvaluationLocal,
  onUpdateCourseLocal,
}) => {
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [editingGradeMap, setEditingGradeMap] = useState<Record<string, string>>({});
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});
  const [evalToDelete, setEvalToDelete] = useState<Evaluation | null>(null);

  const activeCourses = courses.filter((c) => !c.isFinished);
  const archivedCourses = courses.filter((c) => c.isFinished);
  const pool = showArchived ? courses : activeCourses;

  const displayedCourses =
    selectedCourseFilter === "all"
      ? pool
      : pool.filter((c) => c.id === selectedCourseFilter);

  const toggleCourseExpand = (courseId: string) => {
    setExpandedCourses((prev) => ({
      ...prev,
      [courseId]: !prev[courseId],
    }));
  };

  const allAreExpanded =
    displayedCourses.length > 0 &&
    displayedCourses.every((c) => expandedCourses[c.id]);

  const handleToggleAll = () => {
    if (allAreExpanded) {
      setExpandedCourses({});
    } else {
      const next: Record<string, boolean> = {};
      displayedCourses.forEach((c) => {
        next[c.id] = true;
      });
      setExpandedCourses(next);
    }
  };

  const handleGradeInputBlur = async (evalItem: Evaluation) => {
    const rawVal = editingGradeMap[evalItem.id];
    if (rawVal === undefined) return;

    const parsed = parseChileanGrade(rawVal);

    setEditingGradeMap((prev) => {
      const copy = { ...prev };
      delete copy[evalItem.id];
      return copy;
    });

    if (!parsed.valid || parsed.value === evalItem.grade) return;

    const nextGrade = parsed.value;
    onUpdateEvaluationLocal({ ...evalItem, grade: nextGrade });
    const supabase = createClient();
    await supabase
      .from("evaluations")
      .update({ grade: nextGrade })
      .eq("id", evalItem.id)
      .eq("user_id", userId);
  };

  const handleCourseSpecialGradeBlur = async (
    course: Course,
    field: "examGrade" | "substitutiveGrade",
    inputEl: HTMLInputElement
  ) => {
    const parsed = parseChileanGrade(inputEl.value);
    if (!parsed.valid) {
      const current =
        field === "examGrade" ? course.examGrade : course.substitutiveGrade;
      inputEl.value = current !== null ? current.toFixed(1) : "";
      return;
    }

    inputEl.value = parsed.formatted;
    const nextGrade = parsed.value;
    const dbField =
      field === "examGrade" ? "exam_grade" : "substitutive_grade";
    onUpdateCourseLocal({ ...course, [field]: nextGrade });
    const supabase = createClient();
    await supabase
      .from("courses")
      .update({ [dbField]: nextGrade })
      .eq("id", course.id)
      .eq("user_id", userId);
  };

  const handleConfirmDeleteEval = async () => {
    if (!evalToDelete) return;
    const target = evalToDelete;
    setEvalToDelete(null);
    onDeleteEvaluationLocal(target.id);
    const supabase = createClient();
    await supabase
      .from("evaluations")
      .delete()
      .eq("id", target.id)
      .eq("user_id", userId);
    toast.info(`"${target.title}" eliminada.`);
  };

  if (courses.length === 0) {
    return (
      <section className="theme-surface flex flex-col items-center justify-center p-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <GraduationCap className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-base font-bold text-primary">
          Calculadora y Guía de Notas
        </h2>
        <p className="mt-1 max-w-md text-xs leading-relaxed text-secondary">
          Aún no tienes ramos creados. Agrega tu primer ramo para registrar
          evaluaciones, ponderaciones y simular tu nota de aprobación (1.0–7.0).
        </p>
        <button
          type="button"
          onClick={onAddCourse}
          className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Crear primer ramo</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Barra de control */}
      <div className="theme-surface flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Award className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-primary sm:text-base">
              Mis Calificaciones y Simulador
            </h2>
            <p className="text-xs text-secondary">
              Escala chilena 1.0 – 7.0 · Aprobación mínima en 4.0
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCourseFilter}
            onChange={(e) => setSelectedCourseFilter(e.target.value)}
            aria-label="Filtrar por ramo"
            className="min-h-[38px] rounded-xl border border-border-subtle bg-subtle/50 px-3 py-1.5 text-xs font-medium text-primary focus:border-border-strong focus:outline-none"
          >
            <option value="all">Todos los ramos ({pool.length})</option>
            {pool.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {archivedCourses.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((prev) => !prev)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                showArchived
                  ? "border-border-strong bg-accent/15 text-accent"
                  : "border-border-subtle bg-subtle/40 text-secondary hover:text-primary"
              }`}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Archivados ({archivedCourses.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-border-subtle bg-subtle/40 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-subtle"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{allAreExpanded ? "Contraer" : "Expandir"}</span>
          </button>
        </div>
      </div>

      {/* Tarjetas por Ramo */}
      <div className="space-y-3">
        {displayedCourses.map((course) => {
          const courseEvals = evaluations.filter((e) => e.courseId === course.id);
          const summary = getCourseAcademicSummary(course, evaluations);
          const isExpanded = Boolean(expandedCourses[course.id]);

          const statusBadgeClass =
            summary.overallStatus === "aprobado"
              ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
              : summary.overallStatus === "reprobado"
                ? "bg-red-500/15 text-red-500 border-red-500/30"
                : summary.overallStatus === "en_riesgo"
                  ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                  : "bg-accent/15 text-accent border-border-strong/30";

          return (
            <section
              key={course.id}
              className="theme-surface overflow-hidden"
              style={{
                borderLeftWidth: "5px",
                borderLeftColor: course.color,
              }}
            >
              {/* Header del Ramo */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <button
                  type="button"
                  onClick={() => toggleCourseExpand(course.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  aria-expanded={isExpanded}
                >
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted transition-transform ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-bold text-primary sm:text-base">
                        {course.name}
                      </h3>
                      {course.isFinished && (
                        <span className="rounded-md bg-subtle px-2 py-0.5 text-[10px] font-semibold text-muted">
                          Archivado
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass}`}
                      >
                        {summary.statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-secondary">
                      {courseEvals.length}{" "}
                      {courseEvals.length === 1 ? "evaluación" : "evaluaciones"} ·{" "}
                      Evaluado: {summary.evaluatedWeight}% / Configurado:{" "}
                      {summary.totalConfiguredWeight}%
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2">
                  {summary.presentationGrade !== null && (
                    <div className="rounded-xl border border-border-subtle bg-subtle/50 px-3 py-1.5 text-center">
                      <span className="block text-[10px] font-semibold uppercase text-muted">
                        NP
                      </span>
                      <NumberTicker
                        value={summary.presentationGrade}
                        className={`text-sm font-bold ${
                          summary.presentationGrade >= 4.0
                            ? "text-emerald-500"
                            : "text-red-500"
                        }`}
                      />
                    </div>
                  )}

                  {summary.finalGrade !== null && (
                    <div className="rounded-xl border border-border-strong/40 bg-accent/10 px-3 py-1.5 text-center">
                      <span className="block text-[10px] font-semibold uppercase text-accent">
                        Final
                      </span>
                      <NumberTicker
                        value={summary.finalGrade}
                        className={`text-sm font-bold ${
                          summary.finalGrade >= 4.0
                            ? "text-emerald-500"
                            : "text-red-500"
                        }`}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditCourse(course)}
                    aria-label={`Editar ${course.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle hover:text-primary"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onAddEvaluation(course.id)}
                    aria-label={`Agregar evaluación en ${course.name}`}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Evaluación</span>
                  </button>
                </div>
              </div>

              {/* Detalle expandido */}
              {isExpanded && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="space-y-4 border-t border-border-subtle bg-subtle/20 p-4"
                >
                  {/* Evaluaciones del ramo */}
                  {courseEvals.length === 0 ? (
                    <p className="text-xs text-muted">
                      No hay evaluaciones registradas para este ramo aún.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {courseEvals.map((ev) => {
                        const isReplaced =
                          summary.replacedEvaluationId === ev.id;
                        const inputValue =
                          editingGradeMap[ev.id] !== undefined
                            ? editingGradeMap[ev.id]
                            : ev.grade !== null
                              ? ev.grade.toFixed(1)
                              : "";

                        return (
                          <div
                            key={ev.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-xs font-bold text-primary sm:text-sm">
                                  {ev.title}
                                </span>
                                <span className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] font-semibold text-secondary">
                                  {ev.weight}%
                                </span>
                                {isReplaced && (
                                  <span className="rounded-md bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">
                                    Reemplazada por Sustitutiva
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="h-3 w-3" aria-hidden="true" />
                                  {ev.date}
                                </span>
                                <span className="font-mono tabular-nums">
                                  {ev.time}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                inputMode="decimal"
                                value={inputValue}
                                onChange={(e) =>
                                  setEditingGradeMap((prev) => ({
                                    ...prev,
                                    [ev.id]: e.target.value,
                                  }))
                                }
                                onBlur={() => void handleGradeInputBlur(ev)}
                                placeholder="Nota"
                                aria-label={`Nota para ${ev.title}`}
                                className={`w-16 rounded-lg border border-border-subtle bg-subtle/50 px-2 py-1.5 text-center font-mono text-xs font-bold tabular-nums focus:border-border-strong focus:outline-none ${
                                  ev.grade !== null
                                    ? ev.grade >= 4.0
                                      ? "text-emerald-500"
                                      : "text-red-500"
                                    : "text-primary"
                                }`}
                              />

                              <button
                                type="button"
                                onClick={() => onEditEvaluation(ev)}
                                aria-label={`Editar ${ev.title}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setEvalToDelete(ev)}
                                aria-label={`Eliminar ${ev.title}`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Examen y Sustitutiva */}
                  {(course.hasExam || course.hasSubstitutive) && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {course.hasExam && (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5">
                          <div>
                            <p className="text-xs font-bold text-primary">
                              Examen Final ({course.examWeight}%)
                            </p>
                            <p className="text-[11px] text-muted">
                              Escala 1.0 – 7.0
                            </p>
                          </div>
                          <input
                            type="text"
                            inputMode="decimal"
                            defaultValue={
                              course.examGrade !== null
                                ? course.examGrade.toFixed(1)
                                : ""
                            }
                            onBlur={(e) =>
                              void handleCourseSpecialGradeBlur(
                                course,
                                "examGrade",
                                e.currentTarget
                              )
                            }
                            placeholder="Pendiente"
                            aria-label={`Nota examen final de ${course.name}`}
                            className="w-20 rounded-lg border border-border-subtle bg-subtle/50 px-2 py-1.5 text-center font-mono text-xs font-bold tabular-nums text-primary"
                          />
                        </div>
                      )}

                      {course.hasSubstitutive && (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5">
                          <div>
                            <p className="text-xs font-bold text-primary">
                              Prueba Sustitutiva
                            </p>
                            <p className="text-[11px] text-muted">
                              Reemplaza la nota más baja
                            </p>
                          </div>
                          <input
                            type="text"
                            inputMode="decimal"
                            defaultValue={
                              course.substitutiveGrade !== null
                                ? course.substitutiveGrade.toFixed(1)
                                : ""
                            }
                            onBlur={(e) =>
                              void handleCourseSpecialGradeBlur(
                                course,
                                "substitutiveGrade",
                                e.currentTarget
                              )
                            }
                            placeholder="Pendiente"
                            aria-label={`Nota sustitutiva de ${course.name}`}
                            className="w-20 rounded-lg border border-border-subtle bg-subtle/50 px-2 py-1.5 text-center font-mono text-xs font-bold tabular-nums text-primary"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Simulador / Peor Escenario */}
                  <div className="rounded-xl border border-border-subtle bg-surface p-3.5 text-xs">
                    <div className="flex items-start gap-2.5">
                      {summary.worstCase.isMathematicallyApproved ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                          aria-hidden="true"
                        />
                      ) : summary.overallStatus === "reprobado" ? (
                        <ShieldAlert
                          className="mt-0.5 h-4 w-4 shrink-0 text-red-500"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                          aria-hidden="true"
                        />
                      )}

                      <div className="space-y-1 text-secondary">
                        {summary.worstCase.examNeededMessage && (
                          <p>{summary.worstCase.examNeededMessage}</p>
                        )}
                        {summary.worstCase.regularNeededMessage && (
                          <p>{summary.worstCase.regularNeededMessage}</p>
                        )}
                        {summary.worstCase.substitutiveAnalysis?.message && (
                          <p className="text-muted">
                            {summary.worstCase.substitutiveAnalysis.message}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                  {/* Barra de progreso evaluado */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <span>Progreso evaluado del ramo</span>
                      <span className="font-mono font-semibold tabular-nums text-secondary">
                        {Math.min(100, summary.evaluatedWeight)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.min(100, summary.evaluatedWeight)}%`,
                        }}
                        transition={{ duration: 0.45, ease: "easeOut" }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: course.color }}
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </section>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={Boolean(evalToDelete)}
        title="Eliminar evaluación"
        description={`¿Eliminar "${evalToDelete?.title ?? ""}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        onConfirm={() => void handleConfirmDeleteEval()}
        onCancel={() => setEvalToDelete(null)}
      />
    </div>
  );
};

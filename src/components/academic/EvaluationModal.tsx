"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Calendar,
  Trash2,
  AlertTriangle,
  Percent,
  Award,
  Loader2,
} from "lucide-react";
import type { Course, Evaluation } from "@/types";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "@/store/useToastStore";
import { createClient } from "@/lib/supabase/client";
import { mapDbToEvaluations } from "@/lib/academic";
import { parseChileanGrade } from "@/utils/gradeUtils";

interface EvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  courses: Course[];
  evaluations: Evaluation[];
  editingEvaluation?: Evaluation | null;
  defaultCourseId?: string;
  onSaved: (evaluation: Evaluation, isNew: boolean) => void;
  onDeleted?: (evaluationId: string) => void;
}

export const EvaluationModal: React.FC<EvaluationModalProps> = (props) => {
  return (
    <AnimatePresence>
      {props.isOpen && (
        <EvaluationModalInner
          key={props.editingEvaluation?.id ?? props.defaultCourseId ?? "new-eval"}
          {...props}
        />
      )}
    </AnimatePresence>
  );
};

const EvaluationModalInner: React.FC<EvaluationModalProps> = ({
  onClose,
  userId,
  courses,
  evaluations,
  editingEvaluation,
  defaultCourseId,
  onSaved,
  onDeleted,
}) => {
  const initialCourseId = (() => {
    if (editingEvaluation) return editingEvaluation.courseId;
    const active = courses.filter((c) => !c.isFinished);
    return (
      defaultCourseId ||
      (active.length > 0 ? active[0].id : courses[0]?.id ?? "")
    );
  })();

  const initialWeight = (() => {
    if (editingEvaluation) return editingEvaluation.weight ?? 25;
    const existingWeight = evaluations
      .filter((e) => e.courseId === initialCourseId)
      .reduce((sum, e) => sum + (e.weight || 0), 0);
    const remaining = Math.max(0, 100 - existingWeight);
    return remaining > 0 ? Math.min(remaining, 25) : 20;
  })();

  const [courseId, setCourseId] = useState(initialCourseId);
  const [title, setTitle] = useState(editingEvaluation?.title ?? "");
  const [date, setDate] = useState(
    () => editingEvaluation?.date || new Date().toISOString().split("T")[0]
  );
  const [time, setTime] = useState(editingEvaluation?.time || "08:30");
  const [weightInput, setWeightInput] = useState<string>(String(initialWeight));
  const [grade, setGrade] = useState(
    editingEvaluation?.grade !== null && editingEvaluation?.grade !== undefined
      ? editingEvaluation.grade.toFixed(1)
      : ""
  );
  const [notes, setNotes] = useState(editingEvaluation?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingWeight = evaluations
    .filter((e) => e.courseId === courseId && e.id !== editingEvaluation?.id)
    .reduce((sum, e) => sum + (e.weight || 0), 0);
  const currentWeightNum = weightInput.trim() === "" ? 0 : Number(weightInput);
  const totalWeightForCourse = existingWeight + currentWeightNum;
  const selectedCourse = courses.find((c) => c.id === courseId);

  const handleGradeBlur = () => {
    const parsed = parseChileanGrade(grade);
    if (parsed.valid) {
      setGrade(parsed.formatted);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId) {
      setError("Debes seleccionar un ramo.");
      return;
    }
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Ingresa un título para la evaluación.");
      return;
    }
    if (!date) {
      setError("Selecciona una fecha válida.");
      return;
    }
    if (
      weightInput.trim() === "" ||
      Number.isNaN(currentWeightNum) ||
      currentWeightNum <= 0 ||
      currentWeightNum > 100
    ) {
      setError("La ponderación debe estar entre 1% y 100%.");
      return;
    }

    const parsedGradeRes = parseChileanGrade(grade);
    if (!parsedGradeRes.valid) {
      setError("La nota debe estar en escala chilena (1.0 a 7.0).");
      return;
    }
    const parsedGrade = parsedGradeRes.value;

    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const payload = {
        user_id: userId,
        course_id: courseId,
        title: trimmedTitle,
        date,
        time,
        weight: currentWeightNum,
        grade: parsedGrade,
        notes: notes.trim(),
      };

      if (editingEvaluation) {
        const { data, error: updErr } = await supabase
          .from("evaluations")
          .update(payload)
          .eq("id", editingEvaluation.id)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updErr || !data) {
          throw new Error(updErr?.message ?? "No se pudo actualizar la evaluación.");
        }
        onSaved(mapDbToEvaluations([data])[0], false);
        toast.success("Evaluación actualizada.");
      } else {
        const { data, error: insErr } = await supabase
          .from("evaluations")
          .insert(payload)
          .select("*")
          .single();

        if (insErr || !data) {
          throw new Error(insErr?.message ?? "No se pudo crear la evaluación.");
        }
        onSaved(mapDbToEvaluations([data])[0], true);
        toast.success("Evaluación creada.");
      }

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al guardar la evaluación."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingEvaluation) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("evaluations")
        .delete()
        .eq("id", editingEvaluation.id)
        .eq("user_id", userId);
      if (delErr) {
        setError(delErr.message);
        toast.error("No se pudo eliminar la evaluación.");
        return;
      }
      toast.info(`"${editingEvaluation.title}" eliminada.`);
      setConfirmDeleteOpen(false);
      onDeleted?.(editingEvaluation.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={editingEvaluation ? "Editar Evaluación" : "Nueva Evaluación"}
            className="theme-elevated flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm"
                  style={{
                    backgroundColor: selectedCourse?.color || "var(--accent-primary)",
                  }}
                >
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-primary sm:text-lg">
                    {editingEvaluation ? "Editar Evaluación" : "Nueva Evaluación"}
                  </h2>
                  <p className="text-xs text-secondary">
                    Certámenes, controles, tareas o entregas
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-primary"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6"
            >
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="eval-course"
                  className="mb-1.5 block text-xs font-medium text-secondary"
                >
                  Ramo
                </label>
                <select
                  id="eval-course"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm text-primary focus:border-border-strong focus:outline-none"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.isFinished ? "(Archivado)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="eval-title"
                  className="mb-1.5 block text-xs font-medium text-secondary"
                >
                  Título de la evaluación
                </label>
                <input
                  id="eval-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Certamen 1, Control 2"
                  className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="eval-date"
                    className="mb-1.5 block text-xs font-medium text-secondary"
                  >
                    Fecha
                  </label>
                  <input
                    id="eval-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs font-mono tabular-nums text-primary focus:border-border-strong focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-secondary">
                    Hora (24h)
                  </label>
                  <TimeInput24
                    value={time}
                    onChange={setTime}
                    popoverAlign="right"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="eval-weight"
                    className="mb-1.5 flex items-center gap-1 text-xs font-medium text-secondary"
                  >
                    <Percent className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    <span>Ponderación (%)</span>
                  </label>
                  <input
                    id="eval-weight"
                    type="text"
                    inputMode="numeric"
                    required
                    value={weightInput}
                    onChange={(e) => {
                      const digits = e.target.value
                        .replace(/\D/g, "")
                        .replace(/^0+(?=\d)/, "");
                      if (digits === "" || Number(digits) <= 100) {
                        setWeightInput(digits);
                      }
                    }}
                    placeholder="25"
                    className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 font-mono text-sm tabular-nums text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
                  />
                  <p
                    className={`mt-1 text-[11px] ${
                      totalWeightForCourse > 100 ? "text-amber-500" : "text-muted"
                    }`}
                  >
                    Total ramo: {totalWeightForCourse}%
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="eval-grade"
                    className="mb-1.5 flex items-center gap-1 text-xs font-medium text-secondary"
                  >
                    <Award className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    <span>Nota (1.0 - 7.0)</span>
                  </label>
                  <input
                    id="eval-grade"
                    type="text"
                    inputMode="decimal"
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    onBlur={handleGradeBlur}
                    placeholder="Ej. 63 → 6.3"
                    className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 font-mono text-sm tabular-nums text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="eval-notes"
                  className="mb-1.5 block text-xs font-medium text-secondary"
                >
                  Temario / Notas (opcional)
                </label>
                <textarea
                  id="eval-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Capítulos, sala, materiales..."
                  className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
                {editingEvaluation ? (
                  <button
                    type="button"
                    disabled={deleting || saving}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/20 disabled:opacity-60"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>{deleting ? "Eliminando..." : "Eliminar"}</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[42px] rounded-xl border border-border-subtle bg-subtle/50 px-4 py-2 text-xs font-semibold text-secondary hover:bg-subtle hover:text-primary"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving || deleting}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:opacity-60"
                  >
                    {saving && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {editingEvaluation ? "Guardar cambios" : "Crear evaluación"}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>

          <ConfirmDialog
            isOpen={confirmDeleteOpen}
            title="Eliminar evaluación"
            description={`¿Eliminar "${editingEvaluation?.title ?? ""}"? Esta acción no se puede deshacer.`}
            confirmLabel="Eliminar"
            loading={deleting}
            onConfirm={() => void handleConfirmDelete()}
            onCancel={() => setConfirmDeleteOpen(false)}
          />
        </motion.div>
  );
};

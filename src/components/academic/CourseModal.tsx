"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Plus,
  Trash2,
  BookOpen,
  Clock,
  MapPin,
  User,
  FileText,
  Check,
  AlertTriangle,
  Archive,
  GraduationCap,
  Percent,
  Loader2,
} from "lucide-react";
import type { Course, CourseSession } from "@/types";
import { DAYS_OF_WEEK } from "@/utils/timeUtils";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "@/store/useToastStore";
import { createClient } from "@/lib/supabase/client";
import {
  createCourseWithSessions,
  updateCourseWithSessions,
} from "@/lib/academic";

interface CourseModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  editingCourse?: Course | null;
  onSaved: (course: Course, isNew: boolean) => void;
  onDeleted?: (courseId: string) => void;
}

const COLOR_PRESETS = [
  "#8B5CF6",
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#06B6D4",
  "#84CC16",
  "#F97316",
  "#6366F1",
  "#14B8A6",
];

function makeTempSession(dayOfWeek = 1): CourseSession {
  return {
    id: `tmp-${Math.random().toString(36).slice(2, 9)}`,
    dayOfWeek,
    startTime: "08:30",
    endTime: "10:00",
    room: "",
  };
}

export const CourseModal: React.FC<CourseModalProps> = (props) => {
  return (
    <AnimatePresence>
      {props.isOpen && (
        <CourseModalInner
          key={props.editingCourse?.id ?? "new-course"}
          {...props}
        />
      )}
    </AnimatePresence>
  );
};

const CourseModalInner: React.FC<CourseModalProps> = ({
  onClose,
  userId,
  editingCourse,
  onSaved,
  onDeleted,
}) => {
  const [name, setName] = useState(editingCourse?.name ?? "");
  const [color, setColor] = useState(
    () => editingCourse?.color || COLOR_PRESETS[0]
  );
  const [professor, setProfessor] = useState(editingCourse?.professor ?? "");
  const [details, setDetails] = useState(editingCourse?.details ?? "");
  const [sessions, setSessions] = useState<CourseSession[]>(() =>
    editingCourse && editingCourse.sessions.length > 0
      ? editingCourse.sessions
      : [makeTempSession(1)]
  );
  const [isFinished, setIsFinished] = useState(
    Boolean(editingCourse?.isFinished)
  );
  const [hasSubstitutive, setHasSubstitutive] = useState(
    Boolean(editingCourse?.hasSubstitutive)
  );
  const [hasExam, setHasExam] = useState(Boolean(editingCourse?.hasExam));
  const [examWeight, setExamWeight] = useState<number>(
    editingCourse?.examWeight ?? 40
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSession = () => {
    setSessions((prev) => [
      ...prev,
      {
        id: `tmp-${Math.random().toString(36).slice(2, 9)}`,
        dayOfWeek: 1,
        startTime: "10:15",
        endTime: "11:45",
        room: "",
      },
    ]);
  };

  const handleRemoveSession = (sessionId: string) => {
    if (sessions.length <= 1) {
      setError("El ramo debe tener al menos un bloque de horario.");
      return;
    }
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleSessionChange = (
    sessionId: string,
    field: keyof CourseSession,
    value: string | number
  ) => {
    setError(null);
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, [field]: value } : s))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Por favor ingresa el nombre del ramo.");
      return;
    }
    if (sessions.length === 0) {
      setError("Debes agregar al menos un bloque de horario.");
      return;
    }
    for (const s of sessions) {
      if (s.startTime >= s.endTime) {
        setError(
          `La hora de inicio (${s.startTime}) debe ser menor a la hora de fin (${s.endTime}).`
        );
        return;
      }
    }
    if (hasExam && (Number.isNaN(examWeight) || examWeight <= 0 || examWeight >= 100)) {
      setError("La ponderación del examen debe estar entre 1% y 99%.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const payload = {
        name: trimmedName,
        color,
        professor: professor.trim(),
        details: details.trim(),
        isFinished,
        hasSubstitutive,
        substitutiveGrade: editingCourse?.substitutiveGrade ?? null,
        hasExam,
        examWeight: hasExam ? Number(examWeight) : 40,
        examGrade: editingCourse?.examGrade ?? null,
        sessions: sessions.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          room: s.room.trim(),
        })),
      };

      if (editingCourse) {
        const updated = await updateCourseWithSessions(
          supabase,
          userId,
          editingCourse.id,
          payload
        );
        onSaved(updated, false);
        toast.success(`Ramo "${updated.name}" actualizado.`);
      } else {
        const created = await createCourseWithSessions(supabase, userId, payload);
        onSaved(created, true);
        toast.success(`Ramo "${created.name}" creado.`);
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el ramo."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingCourse) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("courses")
        .delete()
        .eq("id", editingCourse.id)
        .eq("user_id", userId);
      if (delErr) {
        setError(delErr.message);
        toast.error("No se pudo eliminar el ramo.");
        return;
      }
      toast.info(`Ramo "${editingCourse.name}" eliminado.`);
      setConfirmDeleteOpen(false);
      onDeleted?.(editingCourse.id);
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
            aria-label={editingCourse ? "Editar Ramo" : "Nuevo Ramo"}
            className="theme-elevated flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-sm"
                  style={{ backgroundColor: color }}
                >
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-primary sm:text-lg">
                    {editingCourse ? "Editar Ramo" : "Nuevo Ramo"}
                  </h2>
                  <p className="text-xs text-secondary">
                    Bloques semanales (Lun–Dom) y reglas de aprobación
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

            {/* Form */}
            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6"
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

              {/* Datos básicos */}
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="course-name"
                    className="mb-1.5 block text-xs font-medium text-secondary"
                  >
                    Nombre del ramo
                  </label>
                  <input
                    id="course-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Cálculo III, Bases de Datos"
                    className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  />
                </div>

                {/* Color */}
                <div>
                  <span className="mb-2 block text-xs font-medium text-secondary">
                    Color identificador
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setColor(preset)}
                        aria-label={`Color ${preset}`}
                        className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform ${
                          color === preset
                            ? "scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface"
                            : "opacity-80 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: preset }}
                      >
                        {color === preset && (
                          <Check className="h-4 w-4 text-white" aria-hidden="true" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="course-prof"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-secondary"
                    >
                      <User className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      <span>Profesor/a (opcional)</span>
                    </label>
                    <input
                      id="course-prof"
                      type="text"
                      value={professor}
                      onChange={(e) => setProfessor(e.target.value)}
                      placeholder="Nombre docente"
                      className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="course-details"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-secondary"
                    >
                      <FileText className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      <span>Notas / Sección (opcional)</span>
                    </label>
                    <input
                      id="course-details"
                      type="text"
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      placeholder="Ej. Sección 2, Lab"
                      className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Sesiones semanales (7 días) */}
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-accent" aria-hidden="true" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
                      Bloques Horarios (24h)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSession}
                    className="inline-flex items-center gap-1 rounded-xl bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/25"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Agregar bloque</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {sessions.map((session) => (
                    <div
                      key={session.id}
                      className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border-subtle bg-subtle/40 p-3 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-3">
                        <label className="mb-1 block text-[11px] font-medium text-muted">
                          Día
                        </label>
                        <select
                          value={session.dayOfWeek}
                          onChange={(e) =>
                            handleSessionChange(
                              session.id,
                              "dayOfWeek",
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-xl border border-border-subtle bg-surface px-2.5 py-2 text-xs font-medium text-primary focus:border-border-strong focus:outline-none"
                        >
                          {DAYS_OF_WEEK.map((d) => (
                            <option key={d.day} value={d.day}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:col-span-5">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted">
                            Inicio
                          </label>
                          <TimeInput24
                            value={session.startTime}
                            onChange={(val) =>
                              handleSessionChange(session.id, "startTime", val)
                            }
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-muted">
                            Término
                          </label>
                          <TimeInput24
                            value={session.endTime}
                            onChange={(val) =>
                              handleSessionChange(session.id, "endTime", val)
                            }
                            popoverAlign="right"
                          />
                        </div>
                      </div>

                      <div className="flex items-end gap-1.5 sm:col-span-4">
                        <div className="flex-1">
                          <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-muted">
                            <MapPin className="h-3 w-3" aria-hidden="true" />
                            <span>Sala</span>
                          </label>
                          <input
                            type="text"
                            value={session.room}
                            onChange={(e) =>
                              handleSessionChange(session.id, "room", e.target.value)
                            }
                            placeholder="Ej. A-204"
                            className="w-full rounded-xl border border-border-subtle bg-surface px-2.5 py-2 text-xs text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSession(session.id)}
                          aria-label="Quitar bloque"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-muted transition-colors hover:border-red-500/40 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reglas de Aprobación */}
              <div className="space-y-3 border-t border-border-subtle pt-4">
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-secondary">
                    Reglas de Aprobación y Estado
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-primary">
                      Tiene Examen Final
                    </span>
                    <input
                      type="checkbox"
                      checked={hasExam}
                      onChange={(e) => setHasExam(e.target.checked)}
                      className="h-4 w-4 rounded accent-accent"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5">
                    <span className="text-xs font-medium text-primary">
                      Tiene Prueba Sustitutiva
                    </span>
                    <input
                      type="checkbox"
                      checked={hasSubstitutive}
                      onChange={(e) => setHasSubstitutive(e.target.checked)}
                      className="h-4 w-4 rounded accent-accent"
                    />
                  </label>
                </div>

                {hasExam && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-primary">
                      <Percent className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>Ponderación del Examen (%)</span>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={examWeight}
                      onChange={(e) => setExamWeight(Number(e.target.value))}
                      className="w-20 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-right font-mono text-xs font-semibold tabular-nums text-primary"
                    />
                  </div>
                )}

                {editingCourse && (
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <Archive className="h-4 w-4 text-muted" aria-hidden="true" />
                      <div>
                        <p className="text-xs font-medium text-primary">
                          Archivar ramo (Finalizado)
                        </p>
                        <p className="text-[11px] text-muted">
                          Oculta los bloques de la grilla semanal
                        </p>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={isFinished}
                      onChange={(e) => setIsFinished(e.target.checked)}
                      className="h-4 w-4 rounded accent-accent"
                    />
                  </label>
                )}
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
                {editingCourse ? (
                  <button
                    type="button"
                    disabled={deleting || saving}
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-500 transition-colors hover:bg-red-500/20 disabled:opacity-60"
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
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                  >
                    {saving && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>{editingCourse ? "Guardar cambios" : "Crear ramo"}</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>

          <ConfirmDialog
            isOpen={confirmDeleteOpen}
            title="Eliminar ramo"
            description={`¿Eliminar permanentemente "${editingCourse?.name ?? ""}" y todas sus evaluaciones? Esta acción no se puede deshacer.`}
            confirmLabel="Eliminar ramo"
            loading={deleting}
            onConfirm={() => void handleConfirmDelete()}
            onCancel={() => setConfirmDeleteOpen(false)}
          />
        </motion.div>
  );
};

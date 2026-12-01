"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Upload,
  FileJson,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  BookOpen,
} from "lucide-react";
import type { Course, Evaluation } from "@/types";
import {
  validateCalendarAppExport,
  type ValidatedImportData,
} from "@/lib/importCalendarApp";

interface ImportCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (courses: Course[], evaluations: Evaluation[]) => void;
}

export const ImportCalendarModal: React.FC<ImportCalendarModalProps> = ({
  isOpen,
  onClose,
  onImported,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <ImportCalendarModalInner onClose={onClose} onImported={onImported} />
      )}
    </AnimatePresence>
  );
};

const ImportCalendarModalInner: React.FC<{
  onClose: () => void;
  onImported: (courses: Course[], evaluations: Evaluation[]) => void;
}> = ({ onClose, onImported }) => {
  const [rawJson, setRawJson] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [mode, setMode] = useState<"append" | "replace">("append");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const validation = rawJson.trim()
    ? validateCalendarAppExport(rawJson)
    : null;
  const parsedPreview: ValidatedImportData | null =
    validation && validation.ok ? validation.data : null;
  const validationError =
    validation && !validation.ok ? validation.error : null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setServerError(null);
    const text = await file.text();
    setRawJson(text);
  };

  const handleImport = async () => {
    if (!parsedPreview) return;
    if (mode === "replace" && !confirmReplace) return;

    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/academic/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawJson, mode }),
      });

      const data = (await res.json()) as {
        error?: string;
        courses?: Course[];
        evaluations?: Evaluation[];
      };

      if (!res.ok || !data.courses || !data.evaluations) {
        setServerError(data.error ?? "No se pudo completar la importación.");
        return;
      }

      onImported(data.courses, data.evaluations);
      onClose();
    } catch {
      setServerError("Error de red al importar los datos.");
    } finally {
      setSubmitting(false);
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
        aria-label="Importar Horario y Notas"
        className="theme-elevated flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <FileJson className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary sm:text-lg">
                Importar Horario y Notas
              </h2>
              <p className="text-xs text-secondary">
                Compatible con archivos exportados desde CalendarApp (.json)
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Upload file */}
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong/50 bg-subtle/40 px-4 py-5 text-center transition-colors hover:bg-subtle/70">
            <Upload className="h-6 w-6 text-accent" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-primary">
                {fileName
                  ? `Archivo cargado: ${fileName}`
                  : "Seleccionar archivo calendarapp-export-*.json"}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                O pega el contenido JSON directamente abajo
              </p>
            </div>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>

          {/* Paste JSON */}
          <div>
            <label
              htmlFor="import-json-text"
              className="mb-1.5 block text-xs font-medium text-secondary"
            >
              Contenido JSON
            </label>
            <textarea
              id="import-json-text"
              rows={4}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                setServerError(null);
              }}
              placeholder='{"version": 1, "source": "CalendarApp", "courses": [...], "evaluations": [...]}'
              className="w-full rounded-xl border border-border-subtle bg-subtle/50 p-3 font-mono text-xs text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
            />
          </div>

          {/* Validation error */}
          {(validationError || serverError) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError ?? validationError}</span>
            </div>
          )}

          {/* Live Preview */}
          {parsedPreview && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-3 rounded-2xl border border-border-strong/40 bg-subtle/50 p-4"
            >
              <div className="flex items-center gap-2 text-emerald-500">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold">
                  JSON válido · {parsedPreview.summary.coursesCount} ramos,{" "}
                  {parsedPreview.summary.sessionsCount} sesiones semanales,{" "}
                  {parsedPreview.summary.evaluationsCount} evaluaciones
                </span>
              </div>

              {parsedPreview.courses.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {parsedPreview.courses.map((c) => (
                    <span
                      key={c.sourceId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-medium text-primary"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: c.color }}
                      />
                      <BookOpen className="h-3 w-3 text-muted" aria-hidden="true" />
                      <span>{c.name}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Modo de importación */}
              <div className="space-y-2 border-t border-border-subtle pt-3">
                <p className="text-xs font-semibold text-primary">
                  ¿Cómo deseas importar?
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("append");
                      setConfirmReplace(false);
                    }}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      mode === "append"
                        ? "border-border-strong bg-accent/15 text-primary"
                        : "border-border-subtle bg-surface text-secondary hover:bg-subtle"
                    }`}
                  >
                    <p className="text-xs font-bold">Agregar</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Mantiene tus ramos actuales y suma los importados.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode("replace")}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      mode === "replace"
                        ? "border-red-500/60 bg-red-500/10 text-primary"
                        : "border-border-subtle bg-surface text-secondary hover:bg-subtle"
                    }`}
                  >
                    <p className="text-xs font-bold text-red-500">Reemplazar todo</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      Borra todos tus ramos y notas actuales antes de importar.
                    </p>
                  </button>
                </div>

                {mode === "replace" && (
                  <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
                    <input
                      type="checkbox"
                      checked={confirmReplace}
                      onChange={(e) => setConfirmReplace(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-red-500"
                    />
                    <span>
                      Entiendo que se eliminarán permanentemente todos mis ramos,
                      horarios y evaluaciones actuales antes de importar.
                    </span>
                  </label>
                )}
              </div>
            </motion.div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-border-subtle bg-subtle/50 px-4 py-2 text-xs font-semibold text-secondary hover:bg-subtle hover:text-primary"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={
              !parsedPreview ||
              submitting ||
              (mode === "replace" && !confirmReplace)
            }
            onClick={() => void handleImport()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {submitting ? "Importando..." : "Confirmar importación"}
            </span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

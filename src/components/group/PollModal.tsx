"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Plus,
  Trash2,
  Vote,
  Globe,
  Users,
  Check,
  AlertTriangle,
  Loader2,
  MapPin,
} from "lucide-react";
import type { EventVisibility, GroupMember } from "@/types";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import { createClient } from "@/lib/supabase/client";
import { createPollEvent } from "@/lib/events";

interface PollOptionDraft {
  id: string;
  proposedDate: string;
  startTime: string;
  endTime: string;
}

interface PollModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  members: GroupMember[];
  onCreated: () => void;
}

function makeOptionDraft(offsetDays: number): PollOptionDraft {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return {
    id: `opt-${Math.random().toString(36).slice(2, 9)}`,
    proposedDate: d.toISOString().split("T")[0],
    startTime: "18:00",
    endTime: "21:00",
  };
}

export const PollModal: React.FC<PollModalProps> = (props) => {
  return (
    <AnimatePresence>
      {props.isOpen && <PollModalInner {...props} />}
    </AnimatePresence>
  );
};

const PollModalInner: React.FC<PollModalProps> = ({
  onClose,
  userId,
  members,
  onCreated,
}) => {
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<EventVisibility>("group");
  const [invitedIds, setInvitedIds] = useState<string[]>([]);
  const [options, setOptions] = useState<PollOptionDraft[]>(() => [
    makeOptionDraft(1),
    makeOptionDraft(2),
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otherMembers = members.filter((m) => m.id !== userId);

  const handleAddOption = () => {
    setOptions((prev) => [...prev, makeOptionDraft(prev.length + 1)]);
  };

  const handleRemoveOption = (id: string) => {
    if (options.length <= 2) {
      setError("Una votación debe tener al menos 2 opciones de fecha.");
      return;
    }
    setOptions((prev) => prev.filter((o) => o.id !== id));
  };

  const handleOptionChange = (
    id: string,
    field: keyof PollOptionDraft,
    value: string
  ) => {
    setError(null);
    setOptions((prev) =>
      prev.map((o) => (o.id === id ? { ...o, [field]: value } : o))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Ingresa un título para la votación.");
      return;
    }
    if (options.length < 2) {
      setError("Agrega al menos 2 opciones de fecha y hora.");
      return;
    }
    for (const o of options) {
      if (!o.proposedDate) {
        setError("Todas las opciones deben tener una fecha.");
        return;
      }
      if (o.endTime && o.startTime >= o.endTime) {
        setError("La hora de inicio debe ser menor a la hora de término.");
        return;
      }
    }
    if (visibility === "shared" && invitedIds.length === 0) {
      setError("Selecciona al menos un amigo para una votación compartida.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      await createPollEvent(supabase, userId, {
        title: trimmedTitle,
        description: description.trim(),
        location: location.trim(),
        category: "hangout",
        visibility,
        reminderMinutesBefore: 60,
        invitedUserIds: invitedIds,
        options: options.map((o) => ({
          proposedDate: o.proposedDate,
          startTime: o.startTime,
          endTime: o.endTime || null,
        })),
      });
      onCreated();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la votación."
      );
    } finally {
      setSaving(false);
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
        aria-label="Nueva Votación de Juntada"
        className="theme-elevated flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-accent-contrast shadow-sm">
              <Vote className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary sm:text-lg">
                Nueva Votación de Fecha
              </h2>
              <p className="text-xs text-secondary">
                Propón 2 o más horarios para que el grupo vote
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-subtle hover:text-primary"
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
              htmlFor="poll-title"
              className="mb-1.5 block text-xs font-medium text-secondary"
            >
              Título de la juntada
            </label>
            <input
              id="poll-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Asado fin de semestre, Cine"
              className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisibility("group")}
              className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold ${
                visibility === "group"
                  ? "border-border-strong bg-accent/15 text-primary"
                  : "border-border-subtle bg-subtle/40 text-secondary"
              }`}
            >
              <Globe className="h-4 w-4 text-emerald-500" aria-hidden="true" />
              <span>Todo el grupo</span>
            </button>
            <button
              type="button"
              onClick={() => setVisibility("shared")}
              className={`flex items-center justify-center gap-2 rounded-xl border p-2.5 text-xs font-semibold ${
                visibility === "shared"
                  ? "border-border-strong bg-accent/15 text-primary"
                  : "border-border-subtle bg-subtle/40 text-secondary"
              }`}
            >
              <Users className="h-4 w-4 text-violet-400" aria-hidden="true" />
              <span>Amigos específicos</span>
            </button>
          </div>

          {visibility === "shared" && (
            <div className="flex flex-wrap gap-2 rounded-xl border border-border-subtle bg-subtle/40 p-3">
              {otherMembers.map((m) => {
                const selected = invitedIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      setInvitedIds((prev) =>
                        prev.includes(m.id)
                          ? prev.filter((x) => x !== m.id)
                          : [...prev, m.id]
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      selected
                        ? "border-border-strong bg-accent text-accent-contrast"
                        : "border-border-subtle bg-surface text-secondary"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                    <span>{m.display_name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Opciones de fecha/hora */}
          <div className="space-y-2.5 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-secondary">
                Opciones propuestas ({options.length})
              </span>
              <button
                type="button"
                onClick={handleAddOption}
                className="inline-flex items-center gap-1 rounded-xl bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Opción</span>
              </button>
            </div>

            {options.map((opt, idx) => (
              <div
                key={opt.id}
                className="grid grid-cols-1 gap-2 rounded-2xl border border-border-subtle bg-subtle/40 p-3 sm:grid-cols-12 sm:items-end"
              >
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] text-muted">
                    Fecha #{idx + 1}
                  </label>
                  <input
                    type="date"
                    required
                    value={opt.proposedDate}
                    onChange={(e) =>
                      handleOptionChange(opt.id, "proposedDate", e.target.value)
                    }
                    className="w-full rounded-xl border border-border-subtle bg-surface px-2.5 py-2 font-mono text-xs tabular-nums text-primary"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:col-span-7">
                  <div>
                    <label className="mb-1 block text-[11px] text-muted">
                      Inicio
                    </label>
                    <TimeInput24
                      value={opt.startTime}
                      onChange={(val) =>
                        handleOptionChange(opt.id, "startTime", val)
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-muted">
                      Término
                    </label>
                    <TimeInput24
                      value={opt.endTime}
                      onChange={(val) =>
                        handleOptionChange(opt.id, "endTime", val)
                      }
                      popoverAlign="right"
                    />
                  </div>
                </div>
                <div className="flex justify-end sm:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleRemoveOption(opt.id)}
                    aria-label="Quitar opción"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-surface text-muted hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="poll-location"
                className="mb-1 flex items-center gap-1 text-xs font-medium text-secondary"
              >
                <MapPin className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>Lugar (opcional)</span>
              </label>
              <input
                id="poll-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Parque, casa, Discord..."
                className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs text-primary"
              />
            </div>
            <div>
              <label
                htmlFor="poll-desc"
                className="mb-1 block text-xs font-medium text-secondary"
              >
                Descripción (opcional)
              </label>
              <input
                id="poll-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalles..."
                className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs text-primary"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-border-subtle bg-subtle/50 px-4 py-2 text-xs font-semibold text-secondary"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:opacity-60"
            >
              {saving && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>Publicar votación</span>
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

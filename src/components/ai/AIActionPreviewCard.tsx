"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Lock,
  Users,
  Globe,
  Clock,
  MapPin,
  Bell,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import type {
  AiParsedPayload,
  AiParsedPollOption,
  EventCategory,
  EventVisibility,
  GroupMember,
} from "@/types";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import { createClient } from "@/lib/supabase/client";
import { createPollEvent, saveEventWithParticipants } from "@/lib/events";

interface AIActionPreviewCardProps {
  userId: string;
  members: GroupMember[];
  initialData: AiParsedPayload;
  onConfirmed: (kind: "event" | "poll") => void;
  onDiscard: () => void;
}

export const AIActionPreviewCard: React.FC<AIActionPreviewCardProps> = ({
  userId,
  members,
  initialData,
  onConfirmed,
  onDiscard,
}) => {
  const isPoll = initialData.action === "create_poll";

  const [title, setTitle] = useState(initialData.title);
  const [category, setCategory] = useState<EventCategory>(initialData.category);
  const [visibility, setVisibility] = useState<EventVisibility>(
    initialData.visibility
  );
  const [eventDate, setEventDate] = useState(initialData.eventDate);
  const [startTime, setStartTime] = useState(initialData.startTime);
  const [hasEndTime, setHasEndTime] = useState(
    Boolean(initialData.endTime) && initialData.action !== "create_reminder"
  );
  const [endTime, setEndTime] = useState(initialData.endTime ?? "20:00");
  const [location, setLocation] = useState(initialData.location);
  const [description, setDescription] = useState(initialData.description);
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(
    initialData.reminderMinutesBefore
  );
  const [invitedIds, setInvitedIds] = useState<string[]>(
    initialData.invitedUserIds
  );
  const [pollOptions, setPollOptions] = useState<AiParsedPollOption[]>(() =>
    initialData.pollOptions.length >= 2
      ? initialData.pollOptions
      : [
          {
            proposedDate: initialData.eventDate,
            startTime: initialData.startTime,
            endTime: initialData.endTime,
          },
          {
            proposedDate: initialData.eventDate,
            startTime: "20:00",
            endTime: "22:00",
          },
        ]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otherMembers = members.filter((m) => m.id !== userId);

  const toggleInvite = (id: string) => {
    setInvitedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Ingresa un título antes de guardar.");
      return;
    }
    if (visibility === "shared" && invitedIds.length === 0) {
      setError("Selecciona al menos un amigo para visibilidad compartida.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();

      if (isPoll) {
        if (pollOptions.length < 2) {
          setError("Una votación necesita al menos 2 opciones.");
          setSaving(false);
          return;
        }
        await createPollEvent(supabase, userId, {
          title: trimmedTitle,
          description: description.trim(),
          location: location.trim(),
          category: "hangout",
          visibility: visibility === "private" ? "group" : visibility,
          reminderMinutesBefore: reminderMinutes,
          invitedUserIds: invitedIds,
          options: pollOptions,
        });
        onConfirmed("poll");
      } else {
        if (hasEndTime && startTime >= endTime) {
          setError("La hora de inicio debe ser menor a la de término.");
          setSaving(false);
          return;
        }
        await saveEventWithParticipants(supabase, userId, {
          title: trimmedTitle,
          description: description.trim(),
          location: location.trim(),
          category,
          visibility,
          eventDate,
          startTime,
          endTime: hasEndTime ? endTime : null,
          reminderMinutesBefore: reminderMinutes,
          invitedUserIds: invitedIds,
        });
        onConfirmed("event");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar en AgendaPerla."
      );
    } finally {
      setSaving(false);
    }
  }

  const actionLabel =
    initialData.action === "create_poll"
      ? "Votación de Juntada"
      : initialData.action === "create_reminder"
        ? "Recordatorio"
        : "Evento";

  return (
    <motion.form
      onSubmit={handleConfirm}
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      className="theme-surface space-y-4 border-border-strong/50 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
              Vista Previa Editable · {actionLabel}
            </span>
            <p className="text-xs text-secondary">
              Revisa y ajusta los campos antes de guardar en la base de datos.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-secondary">
            Título
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm font-medium text-primary focus:border-border-strong focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-secondary">
            Categoría
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
            className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm text-primary"
          >
            <option value="personal">Personal</option>
            <option value="reminder">Recordatorio</option>
            <option value="hangout">Juntada</option>
            <option value="date">Cita</option>
          </select>
        </div>
      </div>

      {/* Visibilidad */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-secondary">
          Visibilidad
        </span>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "private" as const, label: "Solo yo", icon: Lock },
            { id: "shared" as const, label: "Específicos", icon: Users },
            { id: "group" as const, label: "Grupo", icon: Globe },
          ].map((v) => {
            const Icon = v.icon;
            const active = visibility === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setVisibility(v.id)}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-border-strong bg-accent/15 text-accent"
                    : "border-border-subtle bg-subtle/40 text-secondary"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{v.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {visibility === "shared" && (
        <div className="flex flex-wrap gap-2 rounded-xl border border-border-subtle bg-subtle/40 p-3">
          {otherMembers.map((m) => {
            const selected = invitedIds.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleInvite(m.id)}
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

      {/* Fecha y hora o opciones de votación */}
      {!isPoll ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-secondary">
              Fecha
            </label>
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 font-mono text-xs tabular-nums text-primary"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-secondary">
              <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <span>Inicio</span>
            </label>
            <TimeInput24 value={startTime} onChange={setStartTime} />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs font-medium text-secondary">Término</span>
              <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted">
                <input
                  type="checkbox"
                  checked={hasEndTime}
                  onChange={(e) => setHasEndTime(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-accent"
                />
                <span>Con fin</span>
              </label>
            </div>
            {hasEndTime ? (
              <TimeInput24
                value={endTime}
                onChange={setEndTime}
                popoverAlign="right"
              />
            ) : (
              <div className="rounded-xl border border-border-subtle bg-subtle/30 px-3 py-2 text-xs text-muted">
                Puntual
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2 rounded-2xl border border-border-subtle bg-subtle/30 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-primary">
              Opciones de votación ({pollOptions.length})
            </span>
            <button
              type="button"
              onClick={() =>
                setPollOptions((prev) => [
                  ...prev,
                  { proposedDate: eventDate, startTime: "19:00", endTime: "21:00" },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Opción</span>
            </button>
          </div>

          {pollOptions.map((opt, idx) => (
            <div
              key={idx}
              className="grid grid-cols-1 gap-2 rounded-xl border border-border-subtle bg-surface p-2.5 sm:grid-cols-12 sm:items-center"
            >
              <input
                type="date"
                value={opt.proposedDate}
                onChange={(e) =>
                  setPollOptions((prev) =>
                    prev.map((o, i) =>
                      i === idx ? { ...o, proposedDate: e.target.value } : o
                    )
                  )
                }
                className="rounded-lg border border-border-subtle bg-subtle/40 px-2 py-1.5 font-mono text-xs tabular-nums text-primary sm:col-span-4"
              />
              <div className="grid grid-cols-2 gap-2 sm:col-span-7">
                <TimeInput24
                  value={opt.startTime}
                  onChange={(val) =>
                    setPollOptions((prev) =>
                      prev.map((o, i) =>
                        i === idx ? { ...o, startTime: val } : o
                      )
                    )
                  }
                />
                <TimeInput24
                  value={opt.endTime ?? "21:00"}
                  onChange={(val) =>
                    setPollOptions((prev) =>
                      prev.map((o, i) =>
                        i === idx ? { ...o, endTime: val } : o
                      )
                    )
                  }
                  popoverAlign="right"
                />
              </div>
              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  disabled={pollOptions.length <= 2}
                  onClick={() =>
                    setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:text-red-500 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-medium text-secondary">
            <MapPin className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <span>Ubicación / Link</span>
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Opcional"
            className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs text-primary"
          />
        </div>
        <div>
          <label className="mb-1 flex items-center gap-1 text-xs font-medium text-secondary">
            <Bell className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <span>Recordatorio</span>
          </label>
          <select
            value={reminderMinutes === null ? "" : String(reminderMinutes)}
            onChange={(e) =>
              setReminderMinutes(
                e.target.value === "" ? null : Number(e.target.value)
              )
            }
            className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs text-primary"
          >
            <option value="">Sin recordatorio</option>
            <option value="15">15 minutos antes</option>
            <option value="60">1 hora antes</option>
            <option value="1440">24 horas antes</option>
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-secondary">
          Descripción
        </label>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Notas adicionales..."
          className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs text-primary"
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
        <button
          type="button"
          onClick={onDiscard}
          className="min-h-[42px] rounded-xl border border-border-subtle bg-subtle/50 px-4 py-2 text-xs font-semibold text-secondary hover:text-primary"
        >
          Descartar
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Confirmar y Guardar</span>
        </button>
      </div>
    </motion.form>
  );
};

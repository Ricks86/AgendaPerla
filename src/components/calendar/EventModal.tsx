"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Lock,
  Users,
  Globe,
  MapPin,
  Clock,
  Bell,
  Trash2,
  AlertTriangle,
  Loader2,
  CalendarDays,
  Check,
  Sparkles,
  Heart,
  UserCheck,
} from "lucide-react";
import type {
  CalendarEvent,
  EventCategory,
  EventVisibility,
  GroupMember,
} from "@/types";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "@/store/useToastStore";
import { createClient } from "@/lib/supabase/client";
import { saveEventWithParticipants } from "@/lib/events";

interface EventModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  members: GroupMember[];
  editingEvent?: CalendarEvent | null;
  defaultCategory?: EventCategory;
  defaultDate?: string;
  onSaved: () => void;
}

const CATEGORIES: {
  id: EventCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "personal", label: "Personal", icon: UserCheck },
  { id: "reminder", label: "Recordatorio", icon: Bell },
  { id: "hangout", label: "Juntada", icon: Sparkles },
  { id: "date", label: "Cita", icon: Heart },
];

const VISIBILITIES: {
  id: EventVisibility;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
}[] = [
  {
    id: "private",
    label: "Solo yo",
    desc: "Privado",
    icon: Lock,
    badgeClass: "text-slate-400",
  },
  {
    id: "shared",
    label: "Específicos",
    desc: "Invitados",
    icon: Users,
    badgeClass: "text-violet-400",
  },
  {
    id: "group",
    label: "Grupo",
    desc: "Todos",
    icon: Globe,
    badgeClass: "text-emerald-400",
  },
];

const REMINDER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Sin recordatorio" },
  { value: 15, label: "15 minutos antes" },
  { value: 60, label: "1 hora antes" },
  { value: 1440, label: "24 horas antes" },
];

export const EventModal: React.FC<EventModalProps> = (props) => {
  return (
    <AnimatePresence>
      {props.isOpen && (
        <EventModalInner
          key={props.editingEvent?.id ?? props.defaultCategory ?? "new-event"}
          {...props}
        />
      )}
    </AnimatePresence>
  );
};

const EventModalInner: React.FC<EventModalProps> = ({
  onClose,
  userId,
  members,
  editingEvent,
  defaultCategory,
  defaultDate,
  onSaved,
}) => {
  const isOwner = !editingEvent || editingEvent.creatorId === userId;

  const [title, setTitle] = useState(editingEvent?.title ?? "");
  const [category, setCategory] = useState<EventCategory>(
    editingEvent?.category ?? defaultCategory ?? "personal"
  );
  const [visibility, setVisibility] = useState<EventVisibility>(
    editingEvent?.visibility ??
      (defaultCategory === "hangout" ? "group" : "private")
  );
  const [eventDate, setEventDate] = useState(
    () =>
      editingEvent?.eventDate ??
      defaultDate ??
      new Date().toISOString().split("T")[0]
  );
  const [startTime, setStartTime] = useState(
    editingEvent?.startTime ?? "18:00"
  );
  const [hasEndTime, setHasEndTime] = useState(
    editingEvent ? Boolean(editingEvent.endTime) : true
  );
  const [endTime, setEndTime] = useState(editingEvent?.endTime ?? "20:00");
  const [location, setLocation] = useState(editingEvent?.location ?? "");
  const [description, setDescription] = useState(
    editingEvent?.description ?? ""
  );
  const [reminderMinutes, setReminderMinutes] = useState<number | null>(
    editingEvent?.reminderMinutesBefore ?? 60
  );
  const [invitedIds, setInvitedIds] = useState<string[]>(
    () =>
      editingEvent?.participants
        .map((p) => p.userId)
        .filter((id) => id !== userId) ?? []
  );

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const otherMembers = members.filter((m) => m.id !== userId);

  const toggleInvite = (memberId: string) => {
    setInvitedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) {
      onClose();
      return;
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Ingresa un título para el evento o recordatorio.");
      return;
    }
    if (!eventDate) {
      setError("Selecciona una fecha.");
      return;
    }
    if (hasEndTime && startTime >= endTime) {
      setError("La hora de inicio debe ser menor a la hora de término.");
      return;
    }
    if (visibility === "shared" && invitedIds.length === 0) {
      setError("Selecciona al menos un amigo para un evento compartido.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      await saveEventWithParticipants(
        supabase,
        userId,
        {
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
        },
        editingEvent?.id
      );
      onSaved();
      toast.success(
        editingEvent
          ? `Evento "${trimmedTitle}" actualizado.`
          : `Evento "${trimmedTitle}" creado.`
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el evento."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingEvent || !isOwner) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("events")
        .delete()
        .eq("id", editingEvent.id)
        .eq("creator_id", userId);
      if (delErr) {
        setError(delErr.message);
        toast.error("No se pudo eliminar el evento.");
        return;
      }
      toast.info(`"${editingEvent.title}" eliminado.`);
      setConfirmDeleteOpen(false);
      onSaved();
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
        aria-label={editingEvent ? "Detalle del Evento" : "Nuevo Evento"}
        className="theme-elevated flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-accent-contrast shadow-sm">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary sm:text-lg">
                {editingEvent
                  ? isOwner
                    ? "Editar Evento"
                    : "Detalle del Evento"
                  : "Nuevo Evento o Recordatorio"}
              </h2>
              <p className="text-xs text-secondary">
                Privacidad granular y recordatorios puntuales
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
              htmlFor="ev-title"
              className="mb-1.5 block text-xs font-medium text-secondary"
            >
              Título
            </label>
            <input
              id="ev-title"
              type="text"
              required
              disabled={!isOwner}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Juntada en la plaza, Pagar matrícula"
              className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none disabled:opacity-75"
            />
          </div>

          {/* Categoría */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-secondary">
              Categoría
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={!isOwner}
                    onClick={() => {
                      setCategory(cat.id);
                      if (cat.id === "reminder") setHasEndTime(false);
                    }}
                    className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-border-strong bg-accent/15 text-accent"
                        : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visibilidad */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-secondary">
              Visibilidad (Privacidad)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {VISIBILITIES.map((vis) => {
                const Icon = vis.icon;
                const active = visibility === vis.id;
                return (
                  <button
                    key={vis.id}
                    type="button"
                    disabled={!isOwner}
                    onClick={() => setVisibility(vis.id)}
                    className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-colors ${
                      active
                        ? "border-border-strong bg-accent/15 text-primary"
                        : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? "text-accent" : vis.badgeClass}`}
                      aria-hidden="true"
                    />
                    <span className="mt-1 text-xs font-bold">{vis.label}</span>
                    <span className="text-[10px] text-muted">{vis.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Invitados cuando visibility === 'shared' */}
          {visibility === "shared" && (
            <div className="space-y-2 rounded-2xl border border-border-subtle bg-subtle/40 p-3.5">
              <span className="block text-xs font-semibold text-primary">
                Invitados ({invitedIds.length} seleccionados)
              </span>
              {otherMembers.length === 0 ? (
                <p className="text-xs text-muted">
                  Aún no hay otros miembros registrados en el grupo.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {otherMembers.map((member) => {
                    const selected = invitedIds.includes(member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        disabled={!isOwner}
                        onClick={() => toggleInvite(member.id)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? "border-border-strong bg-accent text-accent-contrast"
                            : "border-border-subtle bg-surface text-secondary hover:bg-subtle"
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>{member.display_name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Fecha y Horas */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="ev-date"
                className="mb-1.5 block text-xs font-medium text-secondary"
              >
                Fecha
              </label>
              <input
                id="ev-date"
                type="date"
                required
                disabled={!isOwner}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 font-mono text-xs tabular-nums text-primary"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1 text-xs font-medium text-secondary">
                <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>Inicio (24h)</span>
              </label>
              <TimeInput24
                value={startTime}
                disabled={!isOwner}
                onChange={setStartTime}
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-secondary">Término</span>
                {isOwner && (
                  <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted">
                    <input
                      type="checkbox"
                      checked={hasEndTime}
                      onChange={(e) => setHasEndTime(e.target.checked)}
                      className="h-3.5 w-3.5 rounded accent-accent"
                    />
                    <span>Con hora fin</span>
                  </label>
                )}
              </div>
              {hasEndTime ? (
                <TimeInput24
                  value={endTime}
                  disabled={!isOwner}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ev-location"
                className="mb-1.5 flex items-center gap-1 text-xs font-medium text-secondary"
              >
                <MapPin className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>Ubicación / Link (opcional)</span>
              </label>
              <input
                id="ev-location"
                type="text"
                disabled={!isOwner}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Plaza, Discord, casa..."
                className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="ev-reminder"
                className="mb-1.5 flex items-center gap-1 text-xs font-medium text-secondary"
              >
                <Bell className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                <span>Recordatorio</span>
              </label>
              <select
                id="ev-reminder"
                disabled={!isOwner}
                value={reminderMinutes === null ? "" : String(reminderMinutes)}
                onChange={(e) =>
                  setReminderMinutes(
                    e.target.value === "" ? null : Number(e.target.value)
                  )
                }
                className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3 py-2 text-xs font-medium text-primary"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option
                    key={opt.label}
                    value={opt.value === null ? "" : String(opt.value)}
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ev-desc"
              className="mb-1.5 block text-xs font-medium text-secondary"
            >
              Descripción (opcional)
            </label>
            <textarea
              id="ev-desc"
              rows={2}
              disabled={!isOwner}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detalles adicionales..."
              className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4">
            {editingEvent && isOwner ? (
              <button
                type="button"
                disabled={deleting || saving}
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/20"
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
                {isOwner ? "Cancelar" : "Cerrar"}
              </button>
              {isOwner && (
                <button
                  type="submit"
                  disabled={saving || deleting}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  {saving && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {editingEvent ? "Guardar cambios" : "Crear evento"}
                  </span>
                </button>
              )}
            </div>
          </div>
        </form>
      </motion.div>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        title="Eliminar evento"
        description={`¿Eliminar "${editingEvent?.title ?? ""}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar evento"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </motion.div>
  );
};

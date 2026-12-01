"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, Clock, Sparkles, Loader2 } from "lucide-react";
import type { AvailabilityPreference, PreferenceLevel } from "@/types";
import { DAYS_OF_WEEK, formatDuration } from "@/utils/timeUtils";
import { TimeInput24 } from "@/components/ui/TimeInput24";
import { createClient } from "@/lib/supabase/client";
import { stripSeconds } from "@/utils/timeUtils";

interface MyAvailabilityPanelProps {
  userId: string;
  initialPreferences: AvailabilityPreference[];
}

export const MyAvailabilityPanel: React.FC<MyAvailabilityPanelProps> = ({
  userId,
  initialPreferences,
}) => {
  const [prefs, setPrefs] =
    useState<AvailabilityPreference[]>(initialPreferences);
  const [dayOfWeek, setDayOfWeek] = useState<number>(5);
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("22:00");
  const [level, setLevel] = useState<PreferenceLevel>("preferred");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (startTime >= endTime) {
      setError("La hora de inicio debe ser menor a la de término.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("availability_preferences")
        .insert({
          user_id: userId,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          preference_level: level,
        })
        .select("*")
        .single();

      if (insErr || !data) {
        setError(insErr?.message ?? "No se pudo guardar la franja.");
        return;
      }

      setPrefs((prev) => [
        ...prev,
        {
          id: data.id,
          userId: data.user_id,
          dayOfWeek: data.day_of_week,
          startTime: stripSeconds(data.start_time),
          endTime: stripSeconds(data.end_time),
          preferenceLevel: data.preference_level as PreferenceLevel,
        },
      ]);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setPrefs((prev) => prev.filter((p) => p.id !== id));
    const supabase = createClient();
    await supabase
      .from("availability_preferences")
      .delete()
      .eq("id", id)
      .eq("user_id", userId);
  }

  return (
    <div className="space-y-4">
      <section className="theme-surface p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-primary">
              Mis Días y Franjas Preferidas
            </h2>
            <p className="text-xs text-secondary">
              Ayuda al grupo a encontrar los mejores horarios para juntarse.
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-3 text-xs font-medium text-red-500">
            {error}
          </p>
        )}

        <form
          onSubmit={handleAdd}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-subtle/40 p-4 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-medium text-secondary">
              Día
            </label>
            <select
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-primary"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d.day} value={d.day}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:col-span-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Desde
              </label>
              <TimeInput24 value={startTime} onChange={setStartTime} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Hasta
              </label>
              <TimeInput24
                value={endTime}
                onChange={setEndTime}
                popoverAlign="right"
              />
            </div>
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs font-medium text-secondary">
              Preferencia
            </label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as PreferenceLevel)}
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2 text-xs font-medium text-primary"
            >
              <option value="preferred">Preferido</option>
              <option value="possible">Disponible si se coordina</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-contrast hover:opacity-95 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Agregar</span>
            </button>
          </div>
        </form>
      </section>

      <section className="theme-surface p-5 sm:p-6">
        <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted">
          Franjas configuradas ({prefs.length})
        </h3>

        {prefs.length === 0 ? (
          <p className="text-xs text-muted">
            No has marcado franjas preferidas todavía.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {prefs.map((p) => {
              const dayName =
                DAYS_OF_WEEK.find((d) => d.day === p.dayOfWeek)?.name ?? "";
              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-2.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-primary">
                        {dayName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          p.preferenceLevel === "preferred"
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-amber-500/15 text-amber-500"
                        }`}
                      >
                        {p.preferenceLevel === "preferred"
                          ? "Preferido"
                          : "Si se coordina"}
                      </span>
                    </div>
                    <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] tabular-nums text-secondary">
                      <Clock className="h-3 w-3 text-muted" aria-hidden="true" />
                      {p.startTime}–{p.endTime} (
                      {formatDuration(p.startTime, p.endTime)})
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDelete(p.id)}
                    aria-label="Eliminar franja"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

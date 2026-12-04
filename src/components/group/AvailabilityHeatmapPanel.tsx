"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Users,
  Sparkles,
  Check,
  CalendarPlus,
  Loader2,
  BarChart3,
} from "lucide-react";
import type {
  AvailabilityCrossResult,
  AvailabilityRecommendation,
  GroupMember,
} from "@/types";
import {
  DAYS_OF_WEEK,
  formatWeekRangeLabel,
  getWeekStartMonday,
  toIsoDateString,
} from "@/utils/timeUtils";
import { CROSS_START_HOUR, CROSS_END_HOUR } from "@/utils/availabilityUtils";

interface AvailabilityHeatmapPanelProps {
  currentUserId: string;
  members: GroupMember[];
  onCreateHangoutAtSlot: (rec: AvailabilityRecommendation) => void;
}

const HOURS_LIST = Array.from(
  { length: CROSS_END_HOUR - CROSS_START_HOUR + 1 },
  (_, i) => CROSS_START_HOUR + i
);

export const AvailabilityHeatmapPanel: React.FC<
  AvailabilityHeatmapPanelProps
> = ({ currentUserId, members, onCreateHangoutAtSlot }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    members.map((m) => m.id)
  );
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AvailabilityCrossResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const weekMonday = getWeekStartMonday(weekOffset);
  const weekStart = toIsoDateString(weekMonday);
  const weekLabel = formatWeekRangeLabel(weekMonday);

  function toggleMember(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleRunCross() {
    if (selectedIds.length === 0) {
      setError("Selecciona al menos un miembro del grupo.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/availability/cross", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          participantIds: selectedIds,
          weekStart,
        }),
      });
      const data = (await res.json()) as AvailabilityCrossResult & {
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "No se pudo calcular la disponibilidad.");
        return;
      }
      setResult(data);
    } catch {
      setError("Error de red al cruzar disponibilidad.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Selector de amigos y semana */}
      <section className="theme-surface space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <BarChart3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-primary">
                Cruce de Disponibilidad Grupal
              </h2>
              <p className="text-xs text-secondary">
                Calcula huecos libres en común sin exponer ramos ni eventos
                privados.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                weekOffset === 0
                  ? "border-border-strong bg-accent/15 text-accent"
                  : "border-border-subtle bg-subtle/40 text-secondary"
              }`}
            >
              Esta semana
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(1)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                weekOffset === 1
                  ? "border-border-strong bg-accent/15 text-accent"
                  : "border-border-subtle bg-subtle/40 text-secondary"
              }`}
            >
              Próxima semana
            </button>
          </div>
        </div>

        {/* Selección de miembros */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-secondary">
              Participantes ({selectedIds.length}/{members.length}) ·{" "}
              <span className="font-mono">{weekLabel}</span>
            </span>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedIds(members.map((m) => m.id))}
                className="font-semibold text-accent hover:underline"
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([currentUserId])}
                className="font-semibold text-muted hover:text-primary"
              >
                Solo yo
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {members.map((m) => {
              const selected = selectedIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleMember(m.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selected
                      ? "border-border-strong bg-accent text-accent-contrast"
                      : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>
                    {m.display_name}
                    {m.id === currentUserId ? " (Tú)" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-red-500">
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            disabled={loading || selectedIds.length === 0}
            onClick={() => void handleRunCross()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Users className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {loading ? "Calculando..." : "Calcular mejores horarios"}
            </span>
          </motion.button>
        </div>
      </section>

      {result && (
        <>
          {/* Ranking Top 5 Recomendaciones */}
          <section className="theme-surface p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
              <h3 className="text-sm font-bold text-primary">
                Top Mejores Horarios Recomendados
              </h3>
            </div>

            {result.recommendations.length === 0 ? (
              <p className="text-xs text-muted">
                No se encontraron franjas recomendadas para esta selección.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {result.recommendations.map((rec, index) => (
                  <motion.div
                    key={rec.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className={`flex flex-col justify-between gap-3 rounded-2xl border border-border-subtle bg-subtle/40 p-4 ${
                      index === 0 ? "border-beam-card" : ""
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-accent">
                          #{index + 1} · {rec.dayName}
                        </span>
                        <span className="font-mono text-xs font-bold text-emerald-500">
                          {rec.availableCount}/{rec.totalSelected} libres
                        </span>
                      </div>
                      <p className="mt-2 font-mono text-base font-bold tabular-nums text-primary">
                        {rec.startTime} – {rec.endTime}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        Fecha: {rec.dateStr}
                        {rec.preferredCount > 0
                          ? ` · ${rec.preferredCount} prefieren esta franja`
                          : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onCreateHangoutAtSlot(rec)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-contrast hover:opacity-95"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Crear juntada aquí</span>
                    </button>
                  </motion.div>
                ))}
              </div>
            )}
          </section>

          {/* Heatmap / Matriz Semanal */}
          <section className="theme-surface overflow-hidden p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-primary">
                Mapa de Calor Semanal (Disponibilidad)
              </h3>
              <div className="flex items-center gap-3 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="h-3 w-3 rounded bg-emerald-500/80" /> Alta
                  coincidencia
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-3 w-3 rounded bg-amber-500/50" /> Media
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-3 w-3 rounded bg-subtle" /> Baja
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                <div className="mb-1.5 grid grid-cols-8 gap-1 text-center text-[11px] font-bold uppercase text-secondary">
                  <div className="text-muted">Hora</div>
                  {DAYS_OF_WEEK.map((d) => (
                    <div key={d.day}>{d.short}</div>
                  ))}
                </div>

                <div className="space-y-1">
                  {HOURS_LIST.map((hour) => (
                    <div key={hour} className="grid grid-cols-8 gap-1">
                      <div className="flex items-center justify-center font-mono text-[11px] tabular-nums text-muted">
                        {String(hour).padStart(2, "0")}:00
                      </div>
                      {DAYS_OF_WEEK.map((d) => {
                        const slot = result.slots.find(
                          (s) => s.dayOfWeek === d.day && s.hour === hour
                        );
                        if (!slot) return <div key={d.day} />;
                        const ratio =
                          slot.totalSelected > 0
                            ? slot.availableCount / slot.totalSelected
                            : 0;

                        const cellStyle =
                          ratio >= 0.85
                            ? "bg-emerald-500/75 text-white font-bold"
                            : ratio >= 0.6
                              ? "bg-emerald-500/40 text-primary font-semibold"
                              : ratio >= 0.35
                                ? "bg-amber-500/30 text-primary"
                                : "bg-subtle/40 text-muted";

                        return (
                          <div
                            key={`${d.day}-${hour}`}
                            title={`${d.name} ${slot.startTime}: ${slot.availableCount}/${slot.totalSelected} disponibles (${slot.preferredCount} prefieren)`}
                            className={`flex h-7 items-center justify-center rounded-lg font-mono text-[11px] tabular-nums transition-colors ${cellStyle}`}
                          >
                            {slot.availableCount}/{slot.totalSelected}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
};

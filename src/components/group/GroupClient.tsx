"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Users,
  Globe,
  CalendarDays,
  Clock,
  MapPin,
  Plus,
  Check,
  X,
  RefreshCw,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Vote,
  BarChart3,
  Sparkles,
} from "lucide-react";
import type {
  AvailabilityPreference,
  AvailabilityRecommendation,
  CalendarEvent,
  GroupMember,
  RsvpStatus,
  ScheduleAccessLevel,
  SharedScheduleBlock,
} from "@/types";
import { DAYS_OF_WEEK, formatDuration } from "@/utils/timeUtils";
import { createClient } from "@/lib/supabase/client";
import {
  fetchSharedScheduleViaRpc,
  fetchVisibleEvents,
  updateMyRsvp,
} from "@/lib/events";
import { EventModal } from "@/components/calendar/EventModal";
import { PollModal } from "@/components/group/PollModal";
import { PollCard } from "@/components/group/PollCard";
import { MyAvailabilityPanel } from "@/components/group/MyAvailabilityPanel";
import { AvailabilityHeatmapPanel } from "@/components/group/AvailabilityHeatmapPanel";

interface SharedFriendItem {
  member: GroupMember;
  accessLevel: ScheduleAccessLevel;
}

interface GroupClientProps {
  userId: string;
  initialEvents: CalendarEvent[];
  members: GroupMember[];
  sharedFriends: SharedFriendItem[];
  initialPreferences: AvailabilityPreference[];
}

const RSVP_OPTIONS: {
  status: RsvpStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    status: "attending",
    label: "Asisto",
    icon: Check,
    activeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-500",
  },
  {
    status: "reschedule",
    label: "Reagendar",
    icon: RefreshCw,
    activeClass: "border-amber-500/50 bg-amber-500/15 text-amber-500",
  },
  {
    status: "not_attending",
    label: "No puedo",
    icon: X,
    activeClass: "border-red-500/50 bg-red-500/15 text-red-500",
  },
];

export const GroupClient: React.FC<GroupClientProps> = ({
  userId,
  initialEvents,
  members,
  sharedFriends,
  initialPreferences,
}) => {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    "events" | "cross" | "availability" | "schedules"
  >("events");
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [prefilledDate, setPrefilledDate] = useState<string | undefined>(
    undefined
  );
  const [pollModalOpen, setPollModalOpen] = useState(false);
  const [updatingRsvpId, setUpdatingRsvpId] = useState<string | null>(null);

  const [selectedFriendId, setSelectedFriendId] = useState<string>(
    sharedFriends[0]?.member.id ?? ""
  );
  const [sharedBlocks, setSharedBlocks] = useState<SharedScheduleBlock[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [loadedFriendId, setLoadedFriendId] = useState<string | null>(null);

  const activePolls = events.filter(
    (ev) =>
      ev.status === "draft_poll" &&
      (ev.visibility === "group" || ev.visibility === "shared")
  );
  const confirmedGroupEvents = events.filter(
    (ev) =>
      ev.status === "confirmed" &&
      (ev.visibility === "group" || ev.visibility === "shared")
  );

  const memberMap = new Map(members.map((m) => [m.id, m]));

  async function refreshEvents() {
    const supabase = createClient();
    const fresh = await fetchVisibleEvents(supabase);
    setEvents(fresh);
    router.refresh();
  }

  async function handleRsvp(eventId: string, status: RsvpStatus) {
    setUpdatingRsvpId(eventId);
    try {
      const supabase = createClient();
      await updateMyRsvp(supabase, eventId, userId, status);
      await refreshEvents();
    } finally {
      setUpdatingRsvpId(null);
    }
  }

  async function handleSelectFriend(friendId: string) {
    setSelectedFriendId(friendId);
    if (!friendId) return;
    setLoadingSchedule(true);
    try {
      const supabase = createClient();
      const blocks = await fetchSharedScheduleViaRpc(supabase, friendId);
      setSharedBlocks(blocks);
      setLoadedFriendId(friendId);
    } finally {
      setLoadingSchedule(false);
    }
  }

  function handleCreateFromRecommendation(rec: AvailabilityRecommendation) {
    setEditingEvent(null);
    setPrefilledDate(rec.dateStr);
    setEventModalOpen(true);
  }

  const selectedFriendMeta = sharedFriends.find(
    (f) => f.member.id === selectedFriendId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Grupo, Disponibilidad y Votaciones
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Coordina juntadas, cruza horarios libres y vota fechas en grupo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setPollModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
          >
            <Vote className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Nueva Votación</span>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              setEditingEvent(null);
              setPrefilledDate(undefined);
              setEventModalOpen(true);
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Nueva Juntada</span>
          </motion.button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border-subtle bg-surface p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("events")}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === "events"
              ? "bg-accent text-accent-contrast shadow-xs"
              : "text-secondary hover:text-primary"
          }`}
        >
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          <span>
            Juntadas y Votaciones ({activePolls.length + confirmedGroupEvents.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("cross")}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === "cross"
              ? "bg-accent text-accent-contrast shadow-xs"
              : "text-secondary hover:text-primary"
          }`}
        >
          <BarChart3 className="h-4 w-4" aria-hidden="true" />
          <span>Disponibilidad Grupal</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("availability")}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === "availability"
              ? "bg-accent text-accent-contrast shadow-xs"
              : "text-secondary hover:text-primary"
          }`}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Mi Disponibilidad</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("schedules");
            if (selectedFriendId && loadedFriendId !== selectedFriendId) {
              void handleSelectFriend(selectedFriendId);
            }
          }}
          className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            activeTab === "schedules"
              ? "bg-accent text-accent-contrast shadow-xs"
              : "text-secondary hover:text-primary"
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Horarios ({sharedFriends.length})</span>
        </button>
      </div>

      {/* Tab 1: Juntadas y Votaciones */}
      {activeTab === "events" && (
        <div className="space-y-6">
          {activePolls.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                Votaciones abiertas ({activePolls.length})
              </h2>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {activePolls.map((poll) => (
                  <PollCard
                    key={poll.id}
                    event={poll}
                    userId={userId}
                    creator={memberMap.get(poll.creatorId)}
                    onUpdated={() => void refreshEvents()}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {activePolls.length > 0 && (
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
                Juntadas confirmadas ({confirmedGroupEvents.length})
              </h2>
            )}

            {confirmedGroupEvents.length === 0 && activePolls.length === 0 ? (
              <div className="theme-surface p-8 text-center">
                <Users
                  className="mx-auto mb-3 h-10 w-10 text-accent/70"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-primary">
                  Sin juntadas ni votaciones aún
                </h2>
                <p className="mt-1 text-xs text-secondary">
                  Crea una juntada directa o abre una votación multi-fecha para
                  coordinar con tus amigos.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {confirmedGroupEvents.map((ev) => {
                  const creator = memberMap.get(ev.creatorId);
                  const myPart = ev.participants.find((p) => p.userId === userId);
                  const myStatus = myPart?.rsvpStatus ?? "pending";
                  const isCreator = ev.creatorId === userId;

                  return (
                    <motion.article
                      key={ev.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ y: -2 }}
                      className="theme-surface flex flex-col justify-between gap-4 p-5"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-base font-bold text-primary">
                                {ev.title}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  ev.visibility === "group"
                                    ? "bg-emerald-500/15 text-emerald-500"
                                    : "bg-violet-500/15 text-violet-400"
                                }`}
                              >
                                {ev.visibility === "group" ? (
                                  <>
                                    <Globe className="h-3 w-3" aria-hidden="true" />
                                    <span>Grupo</span>
                                  </>
                                ) : (
                                  <>
                                    <Users className="h-3 w-3" aria-hidden="true" />
                                    <span>Compartido</span>
                                  </>
                                )}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted">
                              Organiza:{" "}
                              <span className="font-semibold text-secondary">
                                {isCreator ? "Tú" : creator?.display_name ?? "Amigo"}
                              </span>
                            </p>
                          </div>

                          {isCreator && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingEvent(ev);
                                setPrefilledDate(undefined);
                                setEventModalOpen(true);
                              }}
                              aria-label={`Editar ${ev.title}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-subtle/40 text-muted hover:text-primary"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-secondary">
                          {ev.eventDate && (
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                              <CalendarDays
                                className="h-3.5 w-3.5 text-accent"
                                aria-hidden="true"
                              />
                              {ev.eventDate}
                            </span>
                          )}
                          <span className="font-time inline-flex items-center gap-1 font-mono tabular-nums">
                            <Clock
                              className="h-3.5 w-3.5 text-accent"
                              aria-hidden="true"
                            />
                            {ev.startTime}
                            {ev.endTime ? ` – ${ev.endTime}` : ""}
                          </span>
                          {ev.location && (
                            <span className="inline-flex items-center gap-1 text-muted">
                              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                              {ev.location}
                            </span>
                          )}
                        </div>

                        {ev.description && (
                          <p className="text-xs leading-relaxed text-secondary">
                            {ev.description}
                          </p>
                        )}

                        {ev.participants.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {ev.participants.map((p) => {
                              const statusColor =
                                p.rsvpStatus === "attending"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                                  : p.rsvpStatus === "not_attending"
                                    ? "border-red-500/30 bg-red-500/10 text-red-500"
                                    : p.rsvpStatus === "reschedule"
                                      ? "border-amber-500/30 bg-amber-500/10 text-amber-500"
                                      : "border-border-subtle bg-subtle/40 text-muted";
                              return (
                                <span
                                  key={p.id}
                                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium ${statusColor}`}
                                >
                                  {p.profile?.display_name ?? "Miembro"}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="border-t border-border-subtle pt-3">
                        <div className="grid grid-cols-3 gap-2">
                          {RSVP_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            const active = myStatus === opt.status;
                            return (
                              <button
                                key={opt.status}
                                type="button"
                                disabled={updatingRsvpId === ev.id}
                                onClick={() => void handleRsvp(ev.id, opt.status)}
                                className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                                  active
                                    ? opt.activeClass
                                    : "border-border-subtle bg-subtle/40 text-secondary hover:bg-subtle"
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Cruce de Disponibilidad Grupal */}
      {activeTab === "cross" && (
        <AvailabilityHeatmapPanel
          currentUserId={userId}
          members={members}
          onCreateHangoutAtSlot={handleCreateFromRecommendation}
        />
      )}

      {/* Tab 3: Mi Disponibilidad */}
      {activeTab === "availability" && (
        <MyAvailabilityPanel
          userId={userId}
          initialPreferences={initialPreferences}
        />
      )}

      {/* Tab 4: Visor de Horarios Compartidos */}
      {activeTab === "schedules" && (
        <div className="space-y-4">
          {sharedFriends.length === 0 ? (
            <div className="theme-surface p-8 text-center">
              <EyeOff
                className="mx-auto mb-3 h-10 w-10 text-muted"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-primary">
                Nadie ha compartido su horario contigo aún
              </h2>
              <p className="mt-1 text-xs text-secondary">
                Cada amigo puede activar compartir su horario desde Ajustes.
              </p>
            </div>
          ) : (
            <>
              <div className="theme-surface flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex flex-wrap gap-2">
                  {sharedFriends.map(({ member, accessLevel }) => {
                    const selected = selectedFriendId === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => void handleSelectFriend(member.id)}
                        className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                          selected
                            ? "border-border-strong bg-accent text-accent-contrast"
                            : "border-border-subtle bg-subtle/40 text-primary hover:bg-subtle"
                        }`}
                      >
                        <span>{member.display_name}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                            selected
                              ? "bg-black/20 text-accent-contrast"
                              : "bg-surface text-muted"
                          }`}
                        >
                          {accessLevel === "full_detail" ? "Detalle" : "Ocupado"}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedFriendMeta && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                    <Eye className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>
                      Nivel:{" "}
                      {selectedFriendMeta.accessLevel === "full_detail"
                        ? "Detalle completo"
                        : "Solo disponibilidad (Ocupado)"}
                    </span>
                  </span>
                )}
              </div>

              {loadingSchedule ? (
                <div className="theme-surface flex h-48 items-center justify-center">
                  <Loader2
                    className="h-6 w-6 animate-spin text-accent"
                    aria-hidden="true"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
                  {DAYS_OF_WEEK.map((day) => {
                    const dayBlocks = sharedBlocks.filter(
                      (b) => b.dayOfWeek === day.day
                    );
                    return (
                      <div
                        key={day.day}
                        className="theme-surface flex flex-col gap-2 p-3"
                      >
                        <div className="border-b border-border-subtle pb-2 text-center">
                          <span className="text-xs font-bold uppercase text-primary">
                            {day.name}
                          </span>
                        </div>

                        {dayBlocks.length === 0 ? (
                          <p className="py-4 text-center text-[11px] text-muted">
                            Libre
                          </p>
                        ) : (
                          dayBlocks.map((b, idx) => (
                            <div
                              key={`${day.day}-${idx}`}
                              className="rounded-xl border border-border-subtle bg-subtle/50 p-2.5 text-xs"
                              style={{
                                borderLeftWidth: "4px",
                                borderLeftColor: b.color,
                              }}
                            >
                              <p className="truncate font-bold text-primary">
                                {b.label}
                              </p>
                              <p className="font-time mt-0.5 font-mono text-[11px] tabular-nums text-secondary">
                                {b.startTime}–{b.endTime} (
                                {formatDuration(b.startTime, b.endTime)})
                              </p>
                              {b.room && (
                                <p className="mt-0.5 truncate text-[10px] text-muted">
                                  {b.room}
                                </p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <EventModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        userId={userId}
        members={members}
        editingEvent={editingEvent}
        defaultCategory="hangout"
        defaultDate={prefilledDate}
        onSaved={() => void refreshEvents()}
      />

      <PollModal
        isOpen={pollModalOpen}
        onClose={() => setPollModalOpen(false)}
        userId={userId}
        members={members}
        onCreated={() => void refreshEvents()}
      />
    </div>
  );
};

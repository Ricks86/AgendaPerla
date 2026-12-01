"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Vote,
  CalendarDays,
  Clock,
  MapPin,
  Check,
  RefreshCw,
  X,
  CheckCircle2,
  Globe,
  Users,
  Loader2,
} from "lucide-react";
import type {
  CalendarEvent,
  EventPollOption,
  GroupMember,
  PollVoteType,
} from "@/types";
import { createClient } from "@/lib/supabase/client";
import { castPollVote, confirmPollWinner } from "@/lib/events";

interface PollCardProps {
  event: CalendarEvent;
  userId: string;
  creator?: GroupMember;
  onUpdated: () => void;
}

const VOTE_BUTTONS: {
  vote: PollVoteType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    vote: "yes",
    label: "Asisto",
    icon: Check,
    activeClass: "border-emerald-500/60 bg-emerald-500/15 text-emerald-500",
  },
  {
    vote: "reschedule",
    label: "Reagendar",
    icon: RefreshCw,
    activeClass: "border-amber-500/60 bg-amber-500/15 text-amber-500",
  },
  {
    vote: "no",
    label: "No puedo",
    icon: X,
    activeClass: "border-red-500/60 bg-red-500/15 text-red-500",
  },
];

export const PollCard: React.FC<PollCardProps> = ({
  event,
  userId,
  creator,
  onUpdated,
}) => {
  const [noteText, setNoteText] = useState("");
  const [busyOptionId, setBusyOptionId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const isCreator = event.creatorId === userId;
  const options = event.pollOptions ?? [];

  async function handleVote(optionId: string, vote: PollVoteType) {
    setBusyOptionId(optionId);
    try {
      const supabase = createClient();
      await castPollVote(supabase, optionId, userId, vote, noteText);
      onUpdated();
    } finally {
      setBusyOptionId(null);
    }
  }

  async function handleConfirmWinner(opt: EventPollOption) {
    if (!isCreator) return;
    setConfirmingId(opt.id);
    try {
      const supabase = createClient();
      await confirmPollWinner(supabase, event.id, userId, opt);
      onUpdated();
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="theme-surface space-y-4 border-border-strong/40 p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-accent">
              <Vote className="h-3 w-3" aria-hidden="true" />
              <span>Votación abierta</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-subtle px-2 py-0.5 text-[10px] font-semibold text-secondary">
              {event.visibility === "group" ? (
                <>
                  <Globe className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                  <span>Grupo</span>
                </>
              ) : (
                <>
                  <Users className="h-3 w-3 text-violet-400" aria-hidden="true" />
                  <span>Compartido</span>
                </>
              )}
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-bold text-primary">
            {event.title}
          </h3>
          <p className="text-xs text-muted">
            Organiza: {isCreator ? "Tú" : creator?.display_name ?? "Amigo"}
            {event.location ? (
              <span className="ml-2 inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                {event.location}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {/* Nota opcional */}
      <input
        type="text"
        value={noteText}
        onChange={(e) => setNoteText(e.target.value)}
        placeholder="Nota opcional al votar (ej. 'Llego 15 min tarde')"
        className="w-full rounded-xl border border-border-subtle bg-subtle/40 px-3 py-2 text-xs text-primary placeholder:text-muted focus:border-border-strong focus:outline-none"
      />

      {/* Opciones */}
      <div className="space-y-3">
        {options.map((opt) => {
          const yesCount = opt.votes.filter((v) => v.vote === "yes").length;
          const reschCount = opt.votes.filter(
            (v) => v.vote === "reschedule"
          ).length;
          const noCount = opt.votes.filter((v) => v.vote === "no").length;
          const totalVotes = opt.votes.length;
          const yesPct = totalVotes > 0 ? (yesCount / totalVotes) * 100 : 0;
          const reschPct =
            totalVotes > 0 ? (reschCount / totalVotes) * 100 : 0;
          const myVote = opt.votes.find((v) => v.userId === userId)?.vote;

          return (
            <div
              key={opt.id}
              className="space-y-2.5 rounded-2xl border border-border-subtle bg-subtle/35 p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-xs font-bold text-primary">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <CalendarDays
                      className="h-3.5 w-3.5 text-accent"
                      aria-hidden="true"
                    />
                    {opt.proposedDate}
                  </span>
                  <span className="font-time inline-flex items-center gap-1 font-mono tabular-nums text-secondary">
                    <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    {opt.startTime}
                    {opt.endTime ? `–${opt.endTime}` : ""}
                  </span>
                </div>

                <span className="font-mono text-[11px] font-semibold text-secondary">
                  {yesCount} Asisto · {reschCount} Reag. · {noCount} No
                </span>
              </div>

              {/* Barra de progreso animada */}
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${yesPct}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="bg-emerald-500"
                />
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${reschPct}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="bg-amber-500"
                />
              </div>

              {/* Botones de voto */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="grid flex-1 grid-cols-3 gap-1.5">
                  {VOTE_BUTTONS.map((btn) => {
                    const Icon = btn.icon;
                    const active = myVote === btn.vote;
                    return (
                      <button
                        key={btn.vote}
                        type="button"
                        disabled={busyOptionId === opt.id}
                        onClick={() => void handleVote(opt.id, btn.vote)}
                        className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? btn.activeClass
                            : "border-border-subtle bg-surface text-secondary hover:bg-subtle"
                        }`}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>

                {isCreator && (
                  <button
                    type="button"
                    disabled={confirmingId === opt.id}
                    onClick={() => void handleConfirmWinner(opt)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-accent px-3 py-1 text-[11px] font-semibold text-accent-contrast hover:opacity-95 disabled:opacity-60"
                  >
                    {confirmingId === opt.id ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Confirmar fecha</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.article>
  );
};

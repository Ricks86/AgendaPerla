"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Sparkles,
  Send,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  CalendarDays,
  Users,
} from "lucide-react";
import type { AiParsedPayload, GroupMember } from "@/types";
import { AIActionPreviewCard } from "./AIActionPreviewCard";

const EXAMPLE_PROMPTS = [
  "El sábado a las 18:00 quiero armar una juntada en la plaza con todo el grupo",
  "Recuérdame mañana a las 09:00 pagar la matrícula universitaria",
  "Abramos votación para ver película el viernes a las 19:00 o el sábado a las 17:00",
];

export function AiClient({
  userId,
  members,
}: {
  userId: string;
  members: GroupMember[];
}) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outOfScopeReason, setOutOfScopeReason] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<AiParsedPayload | null>(
    null
  );
  const [savedKind, setSavedKind] = useState<"event" | "poll" | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (trimmed.length < 5) {
      setError("Escribe al menos 5 caracteres.");
      return;
    }

    setLoading(true);
    setError(null);
    setOutOfScopeReason(null);
    setParsedResult(null);
    setSavedKind(null);

    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });

      const data = (await res.json()) as {
        parsed?: AiParsedPayload;
        remainingRequests?: number;
        error?: string;
      };

      if (!res.ok || !data.parsed) {
        setError(data.error ?? "No se pudo procesar tu solicitud.");
        return;
      }

      if (typeof data.remainingRequests === "number") {
        setRemaining(data.remainingRequests);
      }

      if (data.parsed.action === "out_of_scope") {
        setOutOfScopeReason(
          data.parsed.reason ||
            "Solo puedo ayudarte a agendar eventos, recordatorios, citas o votaciones en AgendaPerla."
        );
        return;
      }

      setParsedResult(data.parsed);
    } catch {
      setError("Error de conexión con el asistente IA.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Asistente IA
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Describe en lenguaje natural el evento, recordatorio o votación que
            quieres agendar.
          </p>
        </div>

        {remaining !== null && (
          <span className="rounded-full border border-border-subtle bg-surface px-3 py-1 font-mono text-xs text-muted">
            {remaining}/15 consultas disponibles esta hora
          </span>
        )}
      </div>

      {/* Formulario de entrada */}
      <section className="theme-surface border-beam-card space-y-4 p-5 sm:p-6">
        <form onSubmit={handleAnalyze} className="space-y-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="ai-prompt-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-secondary"
            >
              <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>¿Qué quieres agendar?</span>
            </label>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                prompt.length >= 380 ? "text-amber-500" : "text-muted"
              }`}
            >
              {prompt.length}/400
            </span>
          </div>

          <textarea
            id="ai-prompt-input"
            rows={3}
            maxLength={400}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ej. El viernes a las 19:00 hagamos una juntada en la plaza con todo el grupo..."
            className="w-full rounded-2xl border border-border-subtle bg-subtle/50 p-3.5 text-sm text-primary placeholder:text-muted focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />

          {/* Chips de ejemplo */}
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setPrompt(example)}
                className="rounded-xl border border-border-subtle bg-subtle/40 px-3 py-1.5 text-left text-[11px] text-secondary transition-colors hover:border-border-strong/60 hover:bg-subtle hover:text-primary"
              >
                {example}
              </button>
            ))}
          </div>

          <div className="flex justify-end pt-1">
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={loading || prompt.trim().length < 5}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-accent-contrast shadow-sm hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Interpretando...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Generar vista previa</span>
                </>
              )}
            </motion.button>
          </div>
        </form>
      </section>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs font-medium text-red-500"
        >
          {error}
        </div>
      )}

      {/* Guardrail out_of_scope */}
      {outOfScopeReason && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="theme-surface flex items-start gap-3 border-amber-500/40 bg-amber-500/10 p-4"
        >
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-amber-500"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-bold text-primary">
              Fuera de alcance del asistente
            </p>
            <p className="mt-0.5 text-xs text-secondary">{outOfScopeReason}</p>
          </div>
        </motion.div>
      )}

      {/* Tarjeta de confirmación editable */}
      {parsedResult && (
        <AIActionPreviewCard
          userId={userId}
          members={members}
          initialData={parsedResult}
          onConfirmed={(kind) => {
            setParsedResult(null);
            setPrompt("");
            setSavedKind(kind);
          }}
          onDiscard={() => setParsedResult(null)}
        />
      )}

      {/* Confirmación guardada */}
      {savedKind && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="theme-surface flex flex-wrap items-center justify-between gap-3 border-emerald-500/40 bg-emerald-500/10 p-4"
        >
          <div className="flex items-center gap-2.5 text-emerald-500">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold">
              {savedKind === "poll"
                ? "¡Votación publicada en el grupo!"
                : "¡Guardado en tu agenda correctamente!"}
            </span>
          </div>

          <div className="flex gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-subtle"
            >
              <CalendarDays className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Ver Mi Semana</span>
            </Link>
            <Link
              href="/group"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:bg-subtle"
            >
              <Users className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Ir a Grupo</span>
            </Link>
          </div>
        </motion.div>
      )}
    </div>
  );
}

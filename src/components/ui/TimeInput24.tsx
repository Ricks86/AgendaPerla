"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Clock, Check, X } from "lucide-react";

export interface TimeInput24Props {
  value: string;
  onChange: (timeStr: string) => void;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  popoverAlign?: "left" | "right";
  placeholder?: string;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) =>
  i.toString().padStart(2, "0")
);

const MINUTES_STEPS = [
  "00",
  "05",
  "10",
  "15",
  "20",
  "25",
  "30",
  "35",
  "40",
  "45",
  "50",
  "55",
];

const UNIVERSITY_PRESETS = [
  "08:15",
  "08:30",
  "09:40",
  "10:00",
  "10:45",
  "11:30",
  "12:10",
  "13:50",
  "14:00",
  "15:20",
  "16:00",
  "17:10",
  "18:30",
];

export function formatTimeInput(inputStr: string, prevStr: string): string {
  if (prevStr && prevStr.endsWith(":") && inputStr === prevStr.slice(0, -1)) {
    return prevStr.slice(0, -2);
  }

  const digits = inputStr.replace(/\D/g, "").slice(0, 4);
  if (!digits) return "";

  if (digits.length === 1) {
    const d = parseInt(digits[0], 10);
    if (d >= 3) {
      return `0${d}:`;
    }
    return digits;
  }

  if (digits.length === 2) {
    let h = parseInt(digits.slice(0, 2), 10);
    if (h > 23) h = 23;
    return `${h.toString().padStart(2, "0")}:`;
  }

  if (digits.length === 3) {
    let h = parseInt(digits.slice(0, 2), 10);
    if (h > 23) h = 23;
    let mTen = parseInt(digits[2], 10);
    if (mTen > 5) mTen = 5;
    return `${h.toString().padStart(2, "0")}:${mTen}`;
  }

  let h = parseInt(digits.slice(0, 2), 10);
  if (h > 23) h = 23;
  let m = parseInt(digits.slice(2, 4), 10);
  if (m > 59) m = 59;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export function normalizeTime(timeStr: string, fallback = "08:00"): string {
  if (!timeStr) return fallback;
  const digits = timeStr.replace(/\D/g, "");
  if (!digits) return fallback;

  if (digits.length === 1) {
    return `0${digits}:00`;
  }
  if (digits.length === 2) {
    let h = parseInt(digits, 10);
    if (h > 23) h = 23;
    return `${h.toString().padStart(2, "0")}:00`;
  }
  if (digits.length === 3) {
    let h = parseInt(digits.slice(0, 2), 10);
    if (h > 23) h = 23;
    const m = parseInt(digits[2] + "0", 10);
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
  }

  let h = parseInt(digits.slice(0, 2), 10);
  if (h > 23) h = 23;
  let m = parseInt(digits.slice(2, 4), 10);
  if (m > 59) m = 59;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export const TimeInput24: React.FC<TimeInput24Props> = ({
  value,
  onChange,
  id,
  name,
  disabled = false,
  required = false,
  className = "",
  popoverAlign = "left",
  placeholder = "08:30",
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const displayedValue = draft !== null ? draft : value || "08:30";
  const [currentHour, currentMinute] = (displayedValue || "08:30")
    .split(":")
    .map((s) => s || "00");

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputVal = e.target.value;
    if (inputVal === "") {
      setDraft("");
      return;
    }

    const formatted = formatTimeInput(inputVal, displayedValue);
    setDraft(formatted);

    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(formatted)) {
      onChange(formatted);
    }
  };

  const handleBlur = () => {
    const normalized = normalizeTime(displayedValue, value || "08:00");
    setDraft(null);
    onChange(normalized);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const current = normalizeTime(displayedValue, value || "08:00");
      const [h, m] = current.split(":").map(Number);
      const totalMinutes = (h || 0) * 60 + (m || 0);
      const step = e.shiftKey ? 60 : 15;
      const delta = e.key === "ArrowUp" ? step : -step;
      const newMinutes = (totalMinutes + delta + 1440) % 1440;
      const newH = Math.floor(newMinutes / 60)
        .toString()
        .padStart(2, "0");
      const newM = (newMinutes % 60).toString().padStart(2, "0");
      const result = `${newH}:${newM}`;
      setDraft(null);
      onChange(result);
    }
  };

  const handleSelectHour = (newHour: string) => {
    const min = currentMinute.length === 2 ? currentMinute : "00";
    setDraft(null);
    onChange(`${newHour}:${min}`);
  };

  const handleSelectMinute = (newMinute: string) => {
    const hr = currentHour.length === 2 ? currentHour : "08";
    setDraft(null);
    onChange(`${hr}:${newMinute}`);
  };

  const handleSelectPreset = (preset: string) => {
    setDraft(null);
    onChange(preset);
    setIsOpen(false);
  };

  const displayedMinutes = [...MINUTES_STEPS];
  if (
    currentMinute &&
    currentMinute.length === 2 &&
    !displayedMinutes.includes(currentMinute)
  ) {
    displayedMinutes.push(currentMinute);
    displayedMinutes.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  }

  return (
    <div className="relative inline-block w-full">
      <div className="relative flex items-center">
        <input
          type="text"
          id={id}
          name={name}
          disabled={disabled}
          required={required}
          value={displayedValue}
          onChange={handleInputChange}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={5}
          inputMode="numeric"
          aria-label="Hora en formato de 24 horas (HH:mm)"
          className={`w-full rounded-xl border border-border-subtle bg-subtle/50 py-2 pl-3 pr-9 font-mono text-xs font-medium tabular-nums text-primary placeholder:text-muted focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
        />

        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsOpen((prev) => !prev)}
          className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
          title="Abrir selector de hora (24h)"
          aria-label="Abrir selector de hora (24h)"
          aria-expanded={isOpen}
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.96 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className={`theme-elevated absolute top-full z-50 mt-1.5 w-72 space-y-3 p-3.5 ${
                popoverAlign === "right" ? "right-0" : "left-0"
              }`}
            >
              <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  <span className="text-xs font-bold text-primary">
                    Hora (24 Horas)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-accent/15 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-accent">
                    {normalizeTime(displayedValue)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Cerrar selector de hora"
                    className="rounded-md p-1 text-muted hover:bg-subtle hover:text-primary"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Horarios Frecuentes
                </p>
                <div className="flex max-h-16 flex-wrap gap-1 overflow-y-auto">
                  {UNIVERSITY_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums transition-colors ${
                        displayedValue === preset
                          ? "bg-accent font-bold text-accent-contrast"
                          : "border border-border-subtle bg-subtle/50 text-primary hover:bg-subtle"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Hora (00 - 23)
                  </span>
                  <span className="font-mono text-[10px] font-bold text-accent">
                    {currentHour} h
                  </span>
                </div>
                <div className="grid max-h-24 grid-cols-6 gap-1 overflow-y-auto pr-0.5">
                  {HOURS_24.map((hour) => (
                    <button
                      key={hour}
                      type="button"
                      onClick={() => handleSelectHour(hour)}
                      className={`rounded-md py-1 text-center font-mono text-[11px] font-medium tabular-nums transition-colors ${
                        currentHour === hour
                          ? "bg-accent font-bold text-accent-contrast"
                          : "border border-border-subtle bg-subtle/40 text-primary hover:bg-subtle"
                      }`}
                    >
                      {hour}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Minutos
                  </span>
                  <span className="font-mono text-[10px] font-bold text-accent">
                    {currentMinute} min
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {displayedMinutes.map((minute) => (
                    <button
                      key={minute}
                      type="button"
                      onClick={() => handleSelectMinute(minute)}
                      className={`rounded-md py-1 text-center font-mono text-[11px] font-medium tabular-nums transition-colors ${
                        currentMinute === minute
                          ? "bg-accent font-bold text-accent-contrast"
                          : "border border-border-subtle bg-subtle/40 text-primary hover:bg-subtle"
                      }`}
                    >
                      :{minute}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-border-subtle pt-2">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent py-1.5 text-xs font-semibold text-accent-contrast transition-opacity hover:opacity-95"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Listo</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

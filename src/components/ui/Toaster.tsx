"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { useToastStore } from "@/store/useToastStore";

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 lg:bottom-6"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => {
          const Icon =
            t.variant === "success"
              ? CheckCircle2
              : t.variant === "error"
                ? AlertCircle
                : Info;

          const iconColor =
            t.variant === "success"
              ? "text-emerald-500"
              : t.variant === "error"
                ? "text-red-500"
                : "text-accent";

          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className="theme-elevated pointer-events-auto relative flex w-full max-w-sm items-center gap-3 overflow-hidden px-4 py-3 shadow-lg"
            >
              <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              <p className="flex-1 text-xs font-medium text-primary">
                {t.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Cerrar notificación"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <motion.span
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 3.6, ease: "linear" }}
                style={{ transformOrigin: "left" }}
                className={`absolute inset-x-0 bottom-0 h-[2px] ${
                  t.variant === "success"
                    ? "bg-emerald-500"
                    : t.variant === "error"
                      ? "bg-red-500"
                      : "bg-accent"
                }`}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

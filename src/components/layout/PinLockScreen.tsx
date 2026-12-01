"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Delete, LockKeyhole, LogOut } from "lucide-react";
import { verifyPin } from "@/lib/pin";

interface PinLockScreenProps {
  userId: string;
  displayName: string;
  pinHash: string;
  onUnlock: () => void;
  onSignOut: () => void;
}

const KEYPAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

export function PinLockScreen({
  userId,
  displayName,
  pinHash,
  onUnlock,
  onSignOut,
}: PinLockScreenProps) {
  const [digits, setDigits] = useState("");
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  const attemptVerify = useCallback(
    async (candidate: string) => {
      setChecking(true);
      const valid = await verifyPin(candidate, userId, pinHash);
      if (valid) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => {
          setDigits("");
          setError(false);
          setChecking(false);
        }, 450);
      }
    },
    [onUnlock, pinHash, userId]
  );

  const pushDigit = useCallback(
    (digit: string) => {
      if (checking || digits.length >= 4) return;
      const next = digits + digit;
      setDigits(next);
      setError(false);
      if (next.length === 4) {
        void attemptVerify(next);
      }
    },
    [attemptVerify, checking, digits]
  );

  const popDigit = useCallback(() => {
    if (checking) return;
    setDigits((prev) => prev.slice(0, -1));
    setError(false);
  }, [checking]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        popDigit();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [popDigit, pushDigit]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label="Desbloqueo rápido con PIN"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-canvas/95 px-4 backdrop-blur-md"
    >
      <motion.div
        animate={error ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
        transition={{ duration: 0.35 }}
        className="theme-surface w-full max-w-xs p-6 text-center"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <LockKeyhole className="h-6 w-6" aria-hidden="true" />
        </div>

        <h2 className="text-lg font-bold text-primary">Hola, {displayName}</h2>
        <p className="mt-1 text-xs text-secondary">
          {error ? "PIN incorrecto. Intenta de nuevo." : "Ingresa tu PIN de 4 dígitos"}
        </p>

        <div className="my-6 flex justify-center gap-3.5" aria-live="polite">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <motion.span
                key={idx}
                animate={{
                  scale: filled ? 1.15 : 1,
                }}
                className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                  error
                    ? "border-red-500 bg-red-500"
                    : filled
                      ? "border-accent bg-accent"
                      : "border-border-strong bg-subtle"
                }`}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {KEYPAD.map((key, idx) => {
            if (key === "") {
              return <div key={`empty-${idx}`} />;
            }
            if (key === "del") {
              return (
                <button
                  key="del"
                  type="button"
                  onClick={popDigit}
                  aria-label="Borrar dígito"
                  className="flex min-h-[52px] items-center justify-center rounded-xl border border-border-subtle bg-subtle/60 text-secondary transition-colors hover:bg-subtle hover:text-primary active:scale-95 focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Delete className="h-5 w-5" aria-hidden="true" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                onClick={() => pushDigit(key)}
                className="flex min-h-[52px] items-center justify-center rounded-xl border border-border-subtle bg-subtle/60 font-mono text-lg font-semibold text-primary transition-colors hover:bg-subtle active:scale-95 focus-visible:ring-2 focus-visible:ring-accent"
              >
                {key}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-5 inline-flex min-h-[40px] items-center justify-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>¿Olvidaste tu PIN? Cerrar sesión</span>
        </button>
      </motion.div>
    </motion.div>
  );
}

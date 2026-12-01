"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, LockKeyhole } from "lucide-react";
import type { Profile } from "@/types";
import { createClient } from "@/lib/supabase/client";
import { useAppStore } from "@/store/useAppStore";
import { Sidebar } from "./Sidebar";
import { BottomNav } from "./BottomNav";
import { PinLockScreen } from "./PinLockScreen";

const PIN_SESSION_KEY = "agendaperla-pin-unlocked";

export function AppShell({
  initialProfile,
  children,
}: {
  initialProfile: Profile;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const profile = initialProfile;
  const hydrateFromProfile = useAppStore((s) => s.hydrateFromProfile);
  const isPinLocked = useAppStore((s) => s.isPinLocked);
  const setPinLocked = useAppStore((s) => s.setPinLocked);

  useEffect(() => {
    hydrateFromProfile(profile);
  }, [profile, hydrateFromProfile]);

  useEffect(() => {
    if (!profile.pin_enabled || !profile.pin_hash) {
      setPinLocked(false);
      return;
    }
    try {
      const unlocked = sessionStorage.getItem(PIN_SESSION_KEY) === "true";
      if (!unlocked) {
        setPinLocked(true);
      }
    } catch {
      setPinLocked(true);
    }
  }, [profile.pin_enabled, profile.pin_hash, setPinLocked]);

  function handleUnlockPin() {
    try {
      sessionStorage.setItem(PIN_SESSION_KEY, "true");
    } catch {
      // Ignorar
    }
    setPinLocked(false);
  }

  function handleManualLock() {
    if (!profile.pin_enabled || !profile.pin_hash) return;
    try {
      sessionStorage.removeItem(PIN_SESSION_KEY);
    } catch {
      // Ignorar
    }
    setPinLocked(true);
  }

  async function handleSignOut() {
    try {
      sessionStorage.removeItem(PIN_SESSION_KEY);
    } catch {
      // Ignorar
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh bg-canvas text-primary">
      <Sidebar
        profile={profile}
        onLockPin={handleManualLock}
        onSignOut={handleSignOut}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header móvil compacto */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border-subtle bg-surface/85 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-contrast">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-bold tracking-tight text-primary">
              AgendaPerla
            </span>
          </div>

          <div className="flex items-center gap-2">
            {profile.pin_enabled && (
              <button
                type="button"
                onClick={handleManualLock}
                aria-label="Bloquear con PIN"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-subtle/60 text-secondary hover:text-primary"
              >
                <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-10">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      <BottomNav />

      <AnimatePresence>
        {isPinLocked && profile.pin_enabled && profile.pin_hash && (
          <PinLockScreen
            userId={profile.id}
            displayName={profile.display_name}
            pinHash={profile.pin_hash}
            onUnlock={handleUnlockPin}
            onSignOut={handleSignOut}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

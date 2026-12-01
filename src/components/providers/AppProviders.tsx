"use client";

import { useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { useAppStore } from "@/store/useAppStore";
import { getStoredTheme } from "@/utils/theme";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const setTheme = useAppStore((s) => s.setTheme);

  useEffect(() => {
    const stored = getStoredTheme();
    setTheme(stored.theme, stored.isDarkMode);
  }, [setTheme]);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Ignorar errores de registro SW en entornos sin HTTPS o desarrollo restringido
    });
  }, []);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

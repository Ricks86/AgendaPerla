"use client";

import { create } from "zustand";
import type { Profile, ThemeId } from "@/types";
import { applyThemeToDOM, getThemeMeta } from "@/utils/theme";

interface AppState {
  theme: ThemeId;
  isDarkMode: boolean;
  sidebarCollapsed: boolean;
  isPinLocked: boolean;
  setTheme: (theme: ThemeId, isDarkMode?: boolean) => void;
  setIsDarkMode: (isDark: boolean) => void;
  toggleSidebar: () => void;
  setPinLocked: (locked: boolean) => void;
  hydrateFromProfile: (profile: Pick<Profile, "theme_preference" | "is_dark_mode" | "pin_enabled">) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  theme: "pastel-green",
  isDarkMode: false,
  sidebarCollapsed: false,
  isPinLocked: false,

  setTheme: (theme, isDarkMode) => {
    const meta = getThemeMeta(theme);
    const nextDark = meta.supportsLightDark
      ? (isDarkMode ?? get().isDarkMode)
      : meta.defaultDark;
    applyThemeToDOM(theme, nextDark);
    set({ theme, isDarkMode: nextDark });
  },

  setIsDarkMode: (isDark) => {
    const { theme } = get();
    const meta = getThemeMeta(theme);
    const nextDark = meta.supportsLightDark ? isDark : meta.defaultDark;
    applyThemeToDOM(theme, nextDark);
    set({ isDarkMode: nextDark });
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  setPinLocked: (locked) => set({ isPinLocked: locked }),

  hydrateFromProfile: (profile) => {
    const meta = getThemeMeta(profile.theme_preference);
    const nextDark = meta.supportsLightDark ? profile.is_dark_mode : meta.defaultDark;
    applyThemeToDOM(profile.theme_preference, nextDark);
    set({
      theme: profile.theme_preference,
      isDarkMode: nextDark,
    });
  },
}));

import type { ThemeId, ThemeMeta } from "@/types";

export const THEME_STORAGE_KEY = "agendaperla-theme";
export const DARK_STORAGE_KEY = "agendaperla-dark";

export const THEME_CATALOG: ThemeMeta[] = [
  // 4 Temas Pastel (Claro / Oscuro)
  {
    id: "pastel-green",
    name: "Verde Pastel",
    category: "pastel",
    description: "Esmeralda suave y limpio, heredado de CalendarApp.",
    supportsLightDark: true,
    defaultDark: false,
    preview: {
      canvas: "#F3FAF6",
      surface: "#FFFFFF",
      accent: "#10B981",
      secondary: "#34D399",
      text: "#0F291E",
    },
  },
  {
    id: "pastel-yellow",
    name: "Amarillo Pastel",
    category: "pastel",
    description: "Tonos crema y ámbar cálido de alta legibilidad.",
    supportsLightDark: true,
    defaultDark: false,
    preview: {
      canvas: "#FEF9EC",
      surface: "#FFFFFF",
      accent: "#F59E0B",
      secondary: "#FBBF24",
      text: "#291D09",
    },
  },
  {
    id: "pastel-pink",
    name: "Rosa Pastel",
    category: "pastel",
    description: "Acentos rosados suaves y atmósfera acogedora.",
    supportsLightDark: true,
    defaultDark: false,
    preview: {
      canvas: "#FDF2F7",
      surface: "#FFFFFF",
      accent: "#EC4899",
      secondary: "#F472B6",
      text: "#2D101E",
    },
  },
  {
    id: "pastel-blue",
    name: "Azul Pastel",
    category: "pastel",
    description: "Tonos cielo fríos, serenos y enfocados.",
    supportsLightDark: true,
    defaultDark: false,
    preview: {
      canvas: "#F1F7FE",
      surface: "#FFFFFF",
      accent: "#3B82F6",
      secondary: "#60A5FA",
      text: "#0F1E36",
    },
  },
  // 6 Temas Estéticos
  {
    id: "cyberpunk",
    name: "Cyberpunk 2077",
    category: "aesthetic",
    description: "Glass oscuro con destellos neón cyan y magenta.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#090910",
      surface: "#121324",
      accent: "#00F0FF",
      secondary: "#FF2A85",
      text: "#F0F6FF",
    },
  },
  {
    id: "steampunk",
    name: "Steampunk Brass",
    category: "aesthetic",
    description: "Madera oscura cálida, latón dorado y cobre.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#1A1410",
      surface: "#261D17",
      accent: "#D49B35",
      secondary: "#9C522B",
      text: "#F3E5AB",
    },
  },
  {
    id: "tech-matrix",
    name: "Tech Matrix",
    category: "aesthetic",
    description: "HUD terminal verde fosforescente sobre negro puro.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#030805",
      surface: "#08120C",
      accent: "#00FF66",
      secondary: "#0EA5E9",
      text: "#E6FFF0",
    },
  },
  {
    id: "midnight-obsidian",
    name: "Midnight Obsidian",
    category: "aesthetic",
    description: "Minimalismo nocturno de alto contraste e índigo.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#09090B",
      surface: "#131317",
      accent: "#818CF8",
      secondary: "#38BDF8",
      text: "#F4F4F5",
    },
  },
  {
    id: "minimalist-paper",
    name: "Minimalist Paper",
    category: "aesthetic",
    description: "Papel cálido mate editorial con tinta y terracota.",
    supportsLightDark: false,
    defaultDark: false,
    preview: {
      canvas: "#FAF8F5",
      surface: "#FFFFFF",
      accent: "#1F2937",
      secondary: "#D97757",
      text: "#1C1917",
    },
  },
  {
    id: "sunset-synthwave",
    name: "Sunset Synthwave",
    category: "aesthetic",
    description: "Glass violáceo retro con coral y fucsia atardecer.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#140B29",
      surface: "#21123D",
      accent: "#FF6B4A",
      secondary: "#C026D3",
      text: "#FAF5FF",
    },
  },
  {
    id: "nordic-frost",
    name: "Nordic Frost",
    category: "aesthetic",
    description: "Hielo escandinavo ultra nítido con azul glaciar.",
    supportsLightDark: false,
    defaultDark: false,
    preview: {
      canvas: "#F4F8FB",
      surface: "#FFFFFF",
      accent: "#0284C7",
      secondary: "#38BDF8",
      text: "#0F172A",
    },
  },
  {
    id: "matcha-zen",
    name: "Matcha Zen",
    category: "aesthetic",
    description: "Orgánico japonés cálido con verde matcha y tierra.",
    supportsLightDark: false,
    defaultDark: false,
    preview: {
      canvas: "#F6F5EE",
      surface: "#FFFFFF",
      accent: "#4D7C0F",
      secondary: "#B45309",
      text: "#1C2314",
    },
  },
  {
    id: "crimson-velvet",
    name: "Crimson Velvet",
    category: "aesthetic",
    description: "Lujo nocturno de alto contraste con carmesí y rubí.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#0D080A",
      surface: "#181014",
      accent: "#F43F5E",
      secondary: "#FB7185",
      text: "#FFF1F2",
    },
  },
  {
    id: "oceanic-abyss",
    name: "Oceanic Abyss",
    category: "aesthetic",
    description: "Glass marino profundo con turquesa bioluminiscente.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#040C12",
      surface: "#0A1824",
      accent: "#2DD4BF",
      secondary: "#38BDF8",
      text: "#ECFEFF",
    },
  },
  {
    id: "solar-amber",
    name: "Solar Amber",
    category: "aesthetic",
    description: "Grafito cálido de ingeniería con destellos ámbar solar.",
    supportsLightDark: false,
    defaultDark: true,
    preview: {
      canvas: "#120F0C",
      surface: "#1C1713",
      accent: "#F97316",
      secondary: "#FACC15",
      text: "#FFFBEB",
    },
  },
];

export const VALID_THEME_IDS = new Set<ThemeId>(THEME_CATALOG.map((t) => t.id));

export function getThemeMeta(themeId: ThemeId): ThemeMeta {
  return THEME_CATALOG.find((t) => t.id === themeId) ?? THEME_CATALOG[0];
}

export function isValidThemeId(value: string | null | undefined): value is ThemeId {
  return Boolean(value && VALID_THEME_IDS.has(value as ThemeId));
}

export function applyThemeToDOM(theme: ThemeId, isDarkMode: boolean): void {
  if (typeof document === "undefined") return;

  const meta = getThemeMeta(theme);
  const effectiveDark = meta.supportsLightDark ? isDarkMode : meta.defaultDark;
  const root = document.documentElement;

  root.setAttribute("data-theme", meta.id);

  if (effectiveDark) {
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, meta.id);
    localStorage.setItem(DARK_STORAGE_KEY, String(effectiveDark));
  } catch {
    // Ignorar errores de almacenamiento en modo privado restringido
  }
}

export function getStoredTheme(): { theme: ThemeId; isDarkMode: boolean } {
  if (typeof window === "undefined") {
    return { theme: "pastel-green", isDarkMode: false };
  }

  try {
    const rawTheme = localStorage.getItem(THEME_STORAGE_KEY);
    const rawDark = localStorage.getItem(DARK_STORAGE_KEY);
    const theme: ThemeId = isValidThemeId(rawTheme) ? rawTheme : "pastel-green";
    const meta = getThemeMeta(theme);
    const isDarkMode = meta.supportsLightDark
      ? rawDark === "true"
      : meta.defaultDark;

    return { theme, isDarkMode };
  } catch {
    return { theme: "pastel-green", isDarkMode: false };
  }
}

-- ============================================================================
-- AgendaPerla — Ampliación del catálogo de temas (15 temas en total)
-- Migración: 006_extra_themes.sql
-- ============================================================================

alter table public.profiles
  drop constraint if exists profiles_theme_preference_check;

alter table public.profiles
  add constraint profiles_theme_preference_check
  check (
    theme_preference in (
      'pastel-green',
      'pastel-yellow',
      'pastel-pink',
      'pastel-blue',
      'cyberpunk',
      'steampunk',
      'tech-matrix',
      'midnight-obsidian',
      'minimalist-paper',
      'sunset-synthwave',
      'nordic-frost',
      'matcha-zen',
      'crimson-velvet',
      'oceanic-abyss',
      'solar-amber'
    )
  );

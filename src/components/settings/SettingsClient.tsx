"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Palette,
  Sun,
  Moon,
  Check,
  LockKeyhole,
  ShieldCheck,
  KeyRound,
  Copy,
  RefreshCw,
  User,
  LogOut,
  Loader2,
  Bell,
  Upload,
} from "lucide-react";
import type {
  GroupMember,
  Profile,
  SchedulePermission,
  ThemeId,
  ThemeMeta,
} from "@/types";
import { THEME_CATALOG, getThemeMeta } from "@/utils/theme";
import { useAppStore } from "@/store/useAppStore";
import { createClient } from "@/lib/supabase/client";
import { hashPin, isValidPinFormat } from "@/lib/pin";
import { toast } from "@/store/useToastStore";
import { ImportCalendarModal } from "@/components/academic/ImportCalendarModal";
import { SchedulePrivacyCard } from "@/components/settings/SchedulePrivacyCard";

export function SettingsClient({
  initialProfile,
  members = [],
  initialSchedulePermissions = [],
}: {
  initialProfile: Profile;
  members?: GroupMember[];
  initialSchedulePermissions?: SchedulePermission[];
}) {
  const router = useRouter();
  const activeTheme = useAppStore((s) => s.theme);
  const isDarkMode = useAppStore((s) => s.isDarkMode);
  const setTheme = useAppStore((s) => s.setTheme);
  const setIsDarkMode = useAppStore((s) => s.setIsDarkMode);
  const setPinLocked = useAppStore((s) => s.setPinLocked);

  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [displayName, setDisplayName] = useState(initialProfile.display_name);
  const [emailNotifications, setEmailNotifications] = useState(
    initialProfile.email_notifications
  );
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeFeedback, setThemeFeedback] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  // PIN states
  const [pinInput, setPinInput] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [savingPin, setSavingPin] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Admin invite code states
  const [regeneratingCode, setRegeneratingCode] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const activeMeta = getThemeMeta(activeTheme);
  const pastelThemes = THEME_CATALOG.filter((t) => t.category === "pastel");
  const aestheticThemes = THEME_CATALOG.filter((t) => t.category === "aesthetic");

  async function persistTheme(nextTheme: ThemeId, nextDark: boolean) {
    setSavingTheme(true);
    setThemeFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          theme_preference: nextTheme,
          is_dark_mode: nextDark,
        })
        .eq("id", profile.id);

      if (!error) {
        setProfile((prev) => ({
          ...prev,
          theme_preference: nextTheme,
          is_dark_mode: nextDark,
        }));
        setThemeFeedback("Tema guardado en tu perfil");
        toast.success(`Tema "${getThemeMeta(nextTheme).name}" guardado.`);
      }
    } finally {
      setSavingTheme(false);
    }
  }

  function handleSelectTheme(meta: ThemeMeta) {
    const nextDark = meta.supportsLightDark ? isDarkMode : meta.defaultDark;
    setTheme(meta.id, nextDark);
    void persistTheme(meta.id, nextDark);
  }

  function handleToggleDarkMode() {
    if (!activeMeta.supportsLightDark) return;
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    void persistTheme(activeTheme, nextDark);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (trimmed.length < 2) return;

    setSavingProfile(true);
    setProfileFeedback(null);

    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: trimmed,
          email_notifications: emailNotifications,
        })
        .eq("id", profile.id);

      if (!error) {
        setProfile((prev) => ({
          ...prev,
          display_name: trimmed,
          email_notifications: emailNotifications,
        }));
        setProfileFeedback("Datos actualizados.");
        toast.success("Perfil actualizado.");
        router.refresh();
      } else {
        setProfileFeedback("No se pudo guardar los cambios.");
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePin(e: React.FormEvent) {
    e.preventDefault();
    setPinFeedback(null);

    if (!isValidPinFormat(pinInput)) {
      setPinFeedback({ type: "err", text: "El PIN debe tener 4 dígitos numéricos." });
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinFeedback({ type: "err", text: "Los PIN ingresados no coinciden." });
      return;
    }

    setSavingPin(true);
    try {
      const hashed = await hashPin(pinInput, profile.id);
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          pin_enabled: true,
          pin_hash: hashed,
        })
        .eq("id", profile.id);

      if (error) {
        setPinFeedback({ type: "err", text: "No se pudo guardar el PIN." });
      } else {
        setProfile((prev) => ({ ...prev, pin_enabled: true, pin_hash: hashed }));
        setPinInput("");
        setPinConfirm("");
        setPinFeedback({ type: "ok", text: "PIN de 4 dígitos activado." });
        try {
          sessionStorage.setItem("agendaperla-pin-unlocked", "true");
        } catch {
          // Ignorar
        }
        router.refresh();
      }
    } finally {
      setSavingPin(false);
    }
  }

  async function handleDisablePin() {
    setSavingPin(true);
    setPinFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          pin_enabled: false,
          pin_hash: null,
        })
        .eq("id", profile.id);

      if (!error) {
        setProfile((prev) => ({ ...prev, pin_enabled: false, pin_hash: null }));
        setPinFeedback({ type: "ok", text: "Bloqueo con PIN desactivado." });
        router.refresh();
      }
    } finally {
      setSavingPin(false);
    }
  }

  async function handleRegenerateInviteCode() {
    setRegeneratingCode(true);
    setAdminError(null);
    setCopiedCode(false);

    try {
      const res = await fetch("/api/admin/invite-code", {
        method: "POST",
      });
      const data = (await res.json()) as { inviteCode?: string; error?: string };

      if (!res.ok || !data.inviteCode) {
        setAdminError(data.error ?? "No se pudo regenerar el código.");
        return;
      }

      setGeneratedCode(data.inviteCode);
    } catch {
      setAdminError("Error de red al regenerar el código maestro.");
    } finally {
      setRegeneratingCode(false);
    }
  }

  async function handleCopyCode() {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopiedCode(true);
      toast.success("Código copiado para Discord.");
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // Fallback silencioso
    }
  }

  async function handleSignOut() {
    try {
      sessionStorage.removeItem("agendaperla-pin-unlocked");
    } catch {
      // Ignorar
    }
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Ajustes y Personalización
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Elige tu atmósfera visual, configura tu PIN rápido y administra tu perfil.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-secondary transition-colors hover:bg-subtle hover:text-primary lg:hidden"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Cerrar sesión</span>
        </button>
      </div>

      {/* 1. Selector Visual de 10 Temas */}
      <section className="theme-surface p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-primary">
                Motor Multi-Tema (15 Temas)
              </h2>
              <p className="text-xs text-secondary">
                Vista previa en vivo.{" "}
                {savingTheme
                  ? "Guardando..."
                  : themeFeedback ?? `Activo: ${activeMeta.name}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleDarkMode}
            disabled={!activeMeta.supportsLightDark}
            aria-pressed={isDarkMode}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent"
          >
            {isDarkMode ? (
              <>
                <Moon className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Modo Oscuro</span>
              </>
            ) : (
              <>
                <Sun className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>Modo Claro</span>
              </>
            )}
            {!activeMeta.supportsLightDark && (
              <span className="ml-1 rounded-md bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                Fijo
              </span>
            )}
          </button>
        </div>

        {/* Temas Pastel */}
        <div className="mb-6">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Temas Pastel · Claro / Oscuro
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {pastelThemes.map((meta) => {
              const selected = activeTheme === meta.id;
              return (
                <ThemeCard
                  key={meta.id}
                  meta={meta}
                  selected={selected}
                  onSelect={() => handleSelectTheme(meta)}
                />
              );
            })}
          </div>
        </div>

        {/* Temas Estéticos */}
        <div>
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Temas Estéticos · Atmósferas Distintivas
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {aestheticThemes.map((meta) => {
              const selected = activeTheme === meta.id;
              return (
                <ThemeCard
                  key={meta.id}
                  meta={meta}
                  selected={selected}
                  onSelect={() => handleSelectTheme(meta)}
                />
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2. Perfil y Preferencias */}
        <section className="theme-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <User className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-primary">
                Perfil de usuario
              </h2>
              <p className="text-xs text-secondary">{profile.email}</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label
                htmlFor="settings-display-name"
                className="mb-1.5 block text-xs font-medium text-secondary"
              >
                Nombre o apodo visible
              </label>
              <input
                id="settings-display-name"
                type="text"
                required
                minLength={2}
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-sm text-primary focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle bg-subtle/40 px-3.5 py-3">
              <div className="flex items-center gap-2.5">
                <Bell className="h-4 w-4 text-accent" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium text-primary">
                    Notificaciones y recordatorios por correo
                  </p>
                  <p className="text-xs text-muted">
                    Invitaciones, votaciones y recordatorios vía Brevo
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="h-4 w-4 rounded accent-accent"
              />
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-xs text-secondary">
                {profileFeedback ?? ""}
              </span>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {savingProfile && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Guardar perfil</span>
              </button>
            </div>
          </form>
        </section>

        {/* 3. Bloqueo Rápido con PIN de 4 dígitos */}
        <section className="theme-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <LockKeyhole className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-primary">
                  Bloqueo rápido con PIN
                </h2>
                <p className="text-xs text-secondary">
                  {profile.pin_enabled
                    ? "Activado (4 dígitos)"
                    : "Opcional para proteger tu sesión PWA"}
                </p>
              </div>
            </div>

            {profile.pin_enabled && (
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem("agendaperla-pin-unlocked");
                  } catch {
                    // Ignorar
                  }
                  setPinLocked(true);
                }}
                className="rounded-xl border border-border-subtle bg-subtle/60 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-subtle"
              >
                Bloquear ahora
              </button>
            )}
          </div>

          {pinFeedback && (
            <div
              role="status"
              className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                pinFeedback.type === "ok"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                  : "border-red-500/30 bg-red-500/10 text-red-500"
              }`}
            >
              {pinFeedback.text}
            </div>
          )}

          <form onSubmit={handleSavePin} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="pin-new"
                  className="mb-1 block text-xs font-medium text-secondary"
                >
                  {profile.pin_enabled ? "Nuevo PIN (4 dígitos)" : "PIN (4 dígitos)"}
                </label>
                <input
                  id="pin-new"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  value={pinInput}
                  onChange={(e) =>
                    setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="••••"
                  className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-center font-mono text-base tracking-[0.4em] text-primary focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>
              <div>
                <label
                  htmlFor="pin-confirm"
                  className="mb-1 block text-xs font-medium text-secondary"
                >
                  Confirmar PIN
                </label>
                <input
                  id="pin-confirm"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  pattern="\d{4}"
                  value={pinConfirm}
                  onChange={(e) =>
                    setPinConfirm(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="••••"
                  className="w-full rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2.5 text-center font-mono text-base tracking-[0.4em] text-primary focus:border-border-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {profile.pin_enabled && (
                <button
                  type="button"
                  disabled={savingPin}
                  onClick={handleDisablePin}
                  className="min-h-[42px] rounded-xl border border-border-subtle bg-subtle/50 px-3.5 py-2 text-xs font-semibold text-secondary hover:bg-subtle hover:text-primary disabled:opacity-60"
                >
                  Desactivar PIN
                </button>
              )}
              <button
                type="submit"
                disabled={savingPin || pinInput.length !== 4}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {savingPin && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{profile.pin_enabled ? "Actualizar PIN" : "Activar PIN"}</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* 4. Privacidad de mi Horario */}
      <SchedulePrivacyCard
        userId={profile.id}
        members={members}
        initialPermissions={initialSchedulePermissions}
      />

      {/* 5. Respaldo Académico (Importar desde CalendarApp) */}
      <section className="theme-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-primary">
                Respaldo Académico · Importar desde CalendarApp
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                {importSuccess ??
                  "Importa tus ramos, bloques horarios y notas desde un archivo .json exportado."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-border-subtle bg-subtle/60 px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle"
          >
            <Upload className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Importar Horario y Notas</span>
          </button>
        </div>
      </section>

      <ImportCalendarModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImported={(courses, evaluations) => {
          setImportSuccess(
            `Importación lista: ${courses.length} ramos y ${evaluations.length} evaluaciones guardadas.`
          );
          router.refresh();
        }}
      />

      {/* 5. Panel Admin: Regenerar Código Maestro */}
      {profile.role === "admin" && (
        <section className="theme-surface border-border-strong/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-contrast">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-primary">
                  Administración del Grupo · Código Maestro
                </h2>
                <p className="mt-0.5 text-xs text-secondary">
                  Regenera el código secreto para invitar a nuevos amigos por Discord.
                  El código anterior dejará de funcionar de inmediato.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={regeneratingCode}
              onClick={handleRegenerateInviteCode}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-contrast shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${regeneratingCode ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>
                {regeneratingCode ? "Generando..." : "Regenerar código maestro"}
              </span>
            </button>
          </div>

          {adminError && (
            <p className="mt-3 text-xs font-medium text-red-500">{adminError}</p>
          )}

          {generatedCode && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-strong bg-subtle/70 p-4"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-accent" aria-hidden="true" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Nuevo código (se muestra una sola vez)
                  </p>
                  <p className="font-mono text-lg font-bold tracking-wider text-primary">
                    {generatedCode}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-primary hover:bg-subtle"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Copiar para Discord</span>
                  </>
                )}
              </button>
            </motion.div>
          )}
        </section>
      )}
    </div>
  );
}

function ThemeCard({
  meta,
  selected,
  onSelect,
}: {
  meta: ThemeMeta;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      aria-pressed={selected}
      className={`group flex flex-col rounded-2xl border p-3 text-left transition-all focus-visible:ring-2 focus-visible:ring-accent ${
        selected
          ? "border-border-strong bg-subtle/80 ring-2 ring-accent/40"
          : "border-border-subtle bg-subtle/30 hover:border-border-strong/60 hover:bg-subtle/60"
      }`}
    >
      {/* Mini preview */}
      <div
        className="mb-2.5 flex h-16 w-full flex-col justify-between rounded-xl border p-2.5"
        style={{
          backgroundColor: meta.preview.canvas,
          borderColor: selected ? meta.preview.accent : "rgba(128,128,128,0.22)",
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: meta.preview.accent }}
            />
            <span
              className="h-2 w-10 rounded-full opacity-80"
              style={{ backgroundColor: meta.preview.text }}
            />
          </div>
          {selected && (
            <span
              className="flex h-4 w-4 items-center justify-center rounded-full"
              style={{
                backgroundColor: meta.preview.accent,
                color: meta.preview.canvas,
              }}
            >
              <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </div>

        <div
          className="flex items-center justify-between rounded-lg px-2 py-1"
          style={{ backgroundColor: meta.preview.surface }}
        >
          <span
            className="h-1.5 w-12 rounded-full opacity-60"
            style={{ backgroundColor: meta.preview.text }}
          />
          <span
            className="h-2 w-5 rounded-full"
            style={{ backgroundColor: meta.preview.secondary }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-primary">{meta.name}</span>
      </div>
      <p className="mt-0.5 line-clamp-2 text-xs text-muted">{meta.description}</p>
    </motion.button>
  );
}

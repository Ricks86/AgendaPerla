"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Users,
  GraduationCap,
  Sparkles,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LockKeyhole,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { Profile } from "@/types";
import { useAppStore } from "@/store/useAppStore";
import { getThemeMeta } from "@/utils/theme";

interface SidebarProps {
  profile: Profile;
  onLockPin: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS = [
  { href: "/", label: "Mi Semana", icon: CalendarDays },
  { href: "/group", label: "Juntadas y Votaciones", icon: Users },
  { href: "/academic", label: "Ramos y Notas", icon: GraduationCap },
  { href: "/ai", label: "Asistente IA", icon: Sparkles },
  { href: "/settings", label: "Ajustes", icon: Settings },
];

export function Sidebar({ profile, onLockPin, onSignOut }: SidebarProps) {
  const pathname = usePathname();
  const collapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const activeTheme = useAppStore((s) => s.theme);
  const themeMeta = getThemeMeta(activeTheme);

  const initials = profile.display_name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 76 : 256 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="hidden h-dvh shrink-0 flex-col border-r border-border-subtle bg-surface/90 backdrop-blur-md lg:sticky lg:top-0 lg:flex"
      aria-label="Navegación principal"
    >
      {/* Header */}
      <div className="flex h-16 items-center justify-between border-b border-border-subtle px-3.5">
        <Link
          href="/"
          className="flex items-center gap-2.5 overflow-hidden focus-visible:ring-2 focus-visible:ring-accent"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-contrast shadow-sm">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight text-primary">
                AgendaPerla
              </span>
              <span className="block truncate text-[11px] text-muted">
                {themeMeta.name}
              </span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={collapsed ? "Expandir barra lateral" : "Colapsar barra lateral"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-subtle hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Links */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-2.5 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={`group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
                isActive
                  ? "text-accent-contrast"
                  : "text-secondary hover:bg-subtle hover:text-primary"
              } ${collapsed ? "justify-center px-0" : ""}`}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-accent shadow-sm"
                />
              )}
              <Icon className="relative z-10 h-5 w-5 shrink-0" aria-hidden="true" />
              {!collapsed && (
                <span className="relative z-10 truncate">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-border-subtle p-3">
        <div
          className={`flex items-center gap-2.5 ${
            collapsed ? "flex-col justify-center" : ""
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">
            {initials || "AP"}
          </div>

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-semibold text-primary">
                  {profile.display_name}
                </p>
                {profile.role === "admin" && (
                  <span title="Administrador del grupo">
                    <ShieldCheck
                      className="h-3.5 w-3.5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-muted">{profile.email}</p>
            </div>
          )}
        </div>

        <div
          className={`mt-3 flex gap-1.5 ${
            collapsed ? "flex-col items-center" : ""
          }`}
        >
          {profile.pin_enabled && (
            <button
              type="button"
              onClick={onLockPin}
              title="Bloquear con PIN"
              aria-label="Bloquear con PIN"
              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-subtle/50 px-2.5 text-xs font-medium text-secondary transition-colors hover:bg-subtle hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
            >
              <LockKeyhole className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!collapsed && <span>Bloquear</span>}
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-subtle/50 px-2.5 text-xs font-medium text-secondary transition-colors hover:bg-subtle hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Salir</span>}
          </button>
        </div>
      </div>
    </motion.aside>
  );
}

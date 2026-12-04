"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  Users,
  Plus,
  GraduationCap,
  UserCircle2,
  Sparkles,
  BellPlus,
  CalendarPlus,
  X,
} from "lucide-react";

const LEFT_TABS = [
  { href: "/", label: "Agenda", icon: CalendarDays },
  { href: "/group", label: "Grupo", icon: Users },
];

const RIGHT_TABS = [
  { href: "/academic", label: "Académico", icon: GraduationCap },
  { href: "/settings", label: "Perfil", icon: UserCircle2 },
];

export function BottomNav() {
  const pathname = usePathname();
  const [fabOpen, setFabOpen] = useState(false);

  return (
    <>
      <AnimatePresence>
        {fabOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFabOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
            />
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              role="dialog"
              aria-label="Menú rápido de creación"
              className="theme-elevated fixed inset-x-4 bottom-24 z-50 p-4 lg:hidden"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Acciones rápidas
                </span>
                <button
                  type="button"
                  onClick={() => setFabOpen(false)}
                  aria-label="Cerrar menú rápido"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-subtle hover:text-primary"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid gap-2">
                <Link
                  href="/academic?action=new-course"
                  onClick={() => setFabOpen(false)}
                  className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-subtle"
                >
                  <GraduationCap className="h-4 w-4 text-accent" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Nuevo Ramo</p>
                    <p className="text-xs text-muted">Agregar asignatura y bloques 24h</p>
                  </div>
                </Link>
                <Link
                  href="/academic?action=new-eval"
                  onClick={() => setFabOpen(false)}
                  className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-subtle"
                >
                  <BellPlus className="h-4 w-4 text-accent-secondary" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Nueva Evaluación</p>
                    <p className="text-xs text-muted">Registrar prueba, control o nota</p>
                  </div>
                </Link>
                <Link
                  href="/?action=new-event"
                  onClick={() => setFabOpen(false)}
                  className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-subtle"
                >
                  <CalendarPlus className="h-4 w-4 text-accent" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Crear Evento o Juntada</p>
                    <p className="text-xs text-muted">Privado, compartido o del grupo</p>
                  </div>
                </Link>
                <Link
                  href="/?action=new-reminder"
                  onClick={() => setFabOpen(false)}
                  className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-subtle"
                >
                  <BellPlus className="h-4 w-4 text-accent-secondary" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Nuevo Recordatorio</p>
                    <p className="text-xs text-muted">Aviso puntual en tu agenda</p>
                  </div>
                </Link>
                <Link
                  href="/ai"
                  onClick={() => setFabOpen(false)}
                  className="flex min-h-[44px] items-center gap-3 rounded-xl border border-border-subtle bg-subtle/60 px-3.5 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-subtle"
                >
                  <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Pedir a la IA</p>
                    <p className="text-xs text-muted">Crear evento desde texto natural</p>
                  </div>
                </Link>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border-subtle bg-elevated/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center">
          {LEFT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                  active ? "text-accent" : "text-muted hover:text-primary"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{tab.label}</span>
                {active && (
                  <motion.span
                    layoutId="bottomnav-active-dot"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute top-1 h-1 w-4 rounded-full bg-accent"
                  />
                )}
              </Link>
            );
          })}

          {/* Botón central + animado */}
          <div className="flex items-center justify-center">
            <motion.button
              type="button"
              onClick={() => setFabOpen((prev) => !prev)}
              whileTap={{ scale: 0.92 }}
              animate={{ rotate: fabOpen ? 45 : 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 24 }}
              aria-label="Abrir menú de creación rápida"
              aria-expanded={fabOpen}
              className="-mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-contrast shadow-lg focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
            </motion.button>
          </div>

          {RIGHT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium transition-colors ${
                  active ? "text-accent" : "text-muted hover:text-primary"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{tab.label}</span>
                {active && (
                  <motion.span
                    layoutId="bottomnav-active-dot"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute top-1 h-1 w-4 rounded-full bg-accent"
                  />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

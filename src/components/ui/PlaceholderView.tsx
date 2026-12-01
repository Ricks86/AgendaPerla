import Link from "next/link";
import { ArrowRight, Palette } from "lucide-react";

interface PlaceholderViewProps {
  title: string;
  subtitle: string;
  sprintLabel: string;
  highlights: string[];
  icon: React.ReactNode;
}

export function PlaceholderView({
  title,
  subtitle,
  sprintLabel,
  highlights,
  icon,
}: PlaceholderViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full border border-border-strong/40 bg-accent/10 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
            {sprintLabel}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-primary">
            {title}
          </h1>
          <p className="mt-1 text-sm text-secondary">{subtitle}</p>
        </div>

        <Link
          href="/settings"
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold text-primary transition-colors hover:bg-subtle focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Palette className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Probar 10 temas</span>
          <ArrowRight className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
        </Link>
      </div>

      <section className="theme-surface p-6 sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            {icon}
          </div>
          <div>
            <h2 className="text-base font-semibold text-primary">
              Módulo preparado en la arquitectura
            </h2>
            <p className="mt-0.5 text-sm text-secondary">
              Esta vista forma parte de los próximos sprints y ya cuenta con navegación,
              sesión privada y motor multi-tema activo.
            </p>
          </div>
        </div>

        <ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.map((item) => (
            <li
              key={item}
              className="rounded-xl border border-border-subtle bg-subtle/40 px-4 py-3 text-sm text-secondary"
            >
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

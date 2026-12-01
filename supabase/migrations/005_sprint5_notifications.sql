-- ============================================================================
-- AgendaPerla — Sprint 5: Notificaciones y Recordatorios con Brevo
-- Migración: 005_sprint5_notifications.sql
-- ============================================================================

create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (
    type in ('invite', 'poll_created', 'poll_confirmed', 'reminder')
  ),
  sent_at timestamptz not null default now(),
  unique (event_id, user_id, type)
);

create index if not exists idx_notification_logs_event_user
  on public.notification_logs(event_id, user_id, type);

alter table public.notification_logs enable row level security;

drop policy if exists "notification_logs_select_own" on public.notification_logs;
create policy "notification_logs_select_own"
  on public.notification_logs
  for select
  to authenticated
  using (user_id = auth.uid());

-- Escritura exclusiva desde servidor vía Service Role
grant select on table public.notification_logs to authenticated;
grant all privileges on table public.notification_logs to service_role;

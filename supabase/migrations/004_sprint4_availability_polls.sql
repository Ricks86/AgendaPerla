-- ============================================================================
-- AgendaPerla — Sprint 4: Disponibilidad Grupal, Métricas y Votaciones (RSVP)
-- Migración: 004_sprint4_availability_polls.sql
-- ============================================================================

-- 1. Preferencias de disponibilidad semanal por usuario
create table if not exists public.availability_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time time not null,
  end_time time not null,
  preference_level text not null default 'preferred' check (
    preference_level in ('preferred', 'possible')
  ),
  created_at timestamptz not null default now(),
  check (start_time < end_time)
);

create index if not exists idx_availability_pref_user_id
  on public.availability_preferences(user_id);

alter table public.availability_preferences enable row level security;

drop policy if exists "availability_preferences_select_authenticated" on public.availability_preferences;
create policy "availability_preferences_select_authenticated"
  on public.availability_preferences
  for select
  to authenticated
  using (true);

drop policy if exists "availability_preferences_insert_own" on public.availability_preferences;
create policy "availability_preferences_insert_own"
  on public.availability_preferences
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "availability_preferences_update_own" on public.availability_preferences;
create policy "availability_preferences_update_own"
  on public.availability_preferences
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "availability_preferences_delete_own" on public.availability_preferences;
create policy "availability_preferences_delete_own"
  on public.availability_preferences
  for delete
  to authenticated
  using (user_id = auth.uid());

-- 2. Opciones de fecha/hora en votaciones de juntadas (event_poll_options)
create table if not exists public.event_poll_options (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  proposed_date date not null,
  start_time time not null,
  end_time time,
  created_at timestamptz not null default now()
);

create index if not exists idx_event_poll_options_event_id
  on public.event_poll_options(event_id);

alter table public.event_poll_options enable row level security;

drop policy if exists "event_poll_options_select_visible" on public.event_poll_options;
create policy "event_poll_options_select_visible"
  on public.event_poll_options
  for select
  to authenticated
  using (public.can_view_event(event_id, auth.uid()));

drop policy if exists "event_poll_options_insert_creator" on public.event_poll_options;
create policy "event_poll_options_insert_creator"
  on public.event_poll_options
  for insert
  to authenticated
  with check (public.is_event_creator(event_id, auth.uid()));

drop policy if exists "event_poll_options_delete_creator" on public.event_poll_options;
create policy "event_poll_options_delete_creator"
  on public.event_poll_options
  for delete
  to authenticated
  using (public.is_event_creator(event_id, auth.uid()));

-- 3. Votos por opción (event_poll_votes)
create table if not exists public.event_poll_votes (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.event_poll_options(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  vote text not null check (vote in ('yes', 'no', 'reschedule')),
  note text,
  created_at timestamptz not null default now(),
  unique (option_id, user_id)
);

create index if not exists idx_event_poll_votes_option_id
  on public.event_poll_votes(option_id);
create index if not exists idx_event_poll_votes_user_id
  on public.event_poll_votes(user_id);

alter table public.event_poll_votes enable row level security;

drop policy if exists "event_poll_votes_select_visible" on public.event_poll_votes;
create policy "event_poll_votes_select_visible"
  on public.event_poll_votes
  for select
  to authenticated
  using (
    exists (
      select 1 from public.event_poll_options o
      where o.id = option_id
        and public.can_view_event(o.event_id, auth.uid())
    )
  );

drop policy if exists "event_poll_votes_insert_own" on public.event_poll_votes;
create policy "event_poll_votes_insert_own"
  on public.event_poll_votes
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.event_poll_options o
      where o.id = option_id
        and public.can_view_event(o.event_id, auth.uid())
    )
  );

drop policy if exists "event_poll_votes_update_own" on public.event_poll_votes;
create policy "event_poll_votes_update_own"
  on public.event_poll_votes
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "event_poll_votes_delete_own" on public.event_poll_votes;
create policy "event_poll_votes_delete_own"
  on public.event_poll_votes
  for delete
  to authenticated
  using (user_id = auth.uid());

-- 4. Permisos explícitos para roles de Supabase
grant select, insert, update, delete on table public.availability_preferences to authenticated;
grant select, insert, update, delete on table public.event_poll_options to authenticated;
grant select, insert, update, delete on table public.event_poll_votes to authenticated;

grant all privileges on table public.availability_preferences to service_role;
grant all privileges on table public.event_poll_options to service_role;
grant all privileges on table public.event_poll_votes to service_role;

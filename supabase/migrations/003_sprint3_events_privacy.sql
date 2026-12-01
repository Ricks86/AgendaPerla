-- ============================================================================
-- AgendaPerla — Sprint 3: Eventos, Juntadas, Privacidad Granular y Horarios
-- Migración: 003_sprint3_events_privacy.sql
-- ============================================================================

-- 1. Tabla de Eventos, Recordatorios y Juntadas (events)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  location text not null default '',
  category text not null default 'personal' check (
    category in ('reminder', 'hangout', 'date', 'personal')
  ),
  visibility text not null default 'private' check (
    visibility in ('private', 'shared', 'group')
  ),
  event_date date,
  start_time time not null,
  end_time time,
  status text not null default 'confirmed' check (
    status in ('draft_poll', 'confirmed', 'cancelled')
  ),
  reminder_minutes_before int check (
    reminder_minutes_before is null or reminder_minutes_before >= 0
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_events_creator_id on public.events(creator_id);
create index if not exists idx_events_date on public.events(event_date);

drop trigger if exists trg_events_updated_at on public.events;
create trigger trg_events_updated_at
  before update on public.events
  for each row
  execute function public.handle_updated_at();

-- 2. Tabla de Participantes de Eventos (event_participants)
create table if not exists public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rsvp_status text not null default 'pending' check (
    rsvp_status in ('pending', 'attending', 'not_attending', 'reschedule')
  ),
  note text,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create index if not exists idx_event_participants_event_id on public.event_participants(event_id);
create index if not exists idx_event_participants_user_id on public.event_participants(user_id);

-- 3. Tabla de Permisos de Horario (schedule_permissions)
create table if not exists public.schedule_permissions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  viewer_id uuid references public.profiles(id) on delete cascade,
  access_level text not null check (
    access_level in ('busy_only', 'full_detail')
  ),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_schedule_perm_owner_viewer
  on public.schedule_permissions(owner_id, viewer_id)
  where viewer_id is not null;

create unique index if not exists idx_schedule_perm_owner_group
  on public.schedule_permissions(owner_id)
  where viewer_id is null;

-- 4. Funciones helper SECURITY DEFINER para evitar recursión en RLS
create or replace function public.is_event_creator(ev_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.events
    where id = ev_id and creator_id = uid
  );
$$;

create or replace function public.is_event_participant(ev_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.event_participants
    where event_id = ev_id and user_id = uid
  );
$$;

create or replace function public.can_view_event(ev_id uuid, uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.events e
    where e.id = ev_id
      and (
        e.creator_id = uid
        or e.visibility = 'group'
        or (e.visibility = 'shared' and public.is_event_participant(e.id, uid))
      )
  );
$$;

-- 5. RLS en events
alter table public.events enable row level security;

drop policy if exists "events_select_visible" on public.events;
create policy "events_select_visible"
  on public.events
  for select
  to authenticated
  using (
    creator_id = auth.uid()
    or visibility = 'group'
    or (visibility = 'shared' and public.is_event_participant(id, auth.uid()))
  );

drop policy if exists "events_insert_creator" on public.events;
create policy "events_insert_creator"
  on public.events
  for insert
  to authenticated
  with check (creator_id = auth.uid());

drop policy if exists "events_update_creator" on public.events;
create policy "events_update_creator"
  on public.events
  for update
  to authenticated
  using (creator_id = auth.uid())
  with check (creator_id = auth.uid());

drop policy if exists "events_delete_creator" on public.events;
create policy "events_delete_creator"
  on public.events
  for delete
  to authenticated
  using (creator_id = auth.uid());

-- 6. RLS en event_participants
alter table public.event_participants enable row level security;

drop policy if exists "event_participants_select_visible" on public.event_participants;
create policy "event_participants_select_visible"
  on public.event_participants
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.can_view_event(event_id, auth.uid())
  );

drop policy if exists "event_participants_insert_creator_or_group_rsvp" on public.event_participants;
create policy "event_participants_insert_creator_or_group_rsvp"
  on public.event_participants
  for insert
  to authenticated
  with check (
    public.is_event_creator(event_id, auth.uid())
    or (
      user_id = auth.uid()
      and exists (
        select 1 from public.events e
        where e.id = event_id and e.visibility = 'group'
      )
    )
  );

drop policy if exists "event_participants_update_own_or_creator" on public.event_participants;
create policy "event_participants_update_own_or_creator"
  on public.event_participants
  for update
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_event_creator(event_id, auth.uid())
  )
  with check (
    user_id = auth.uid()
    or public.is_event_creator(event_id, auth.uid())
  );

drop policy if exists "event_participants_delete_creator" on public.event_participants;
create policy "event_participants_delete_creator"
  on public.event_participants
  for delete
  to authenticated
  using (public.is_event_creator(event_id, auth.uid()));

-- 7. RLS en schedule_permissions
alter table public.schedule_permissions enable row level security;

drop policy if exists "schedule_permissions_select_relevant" on public.schedule_permissions;
create policy "schedule_permissions_select_relevant"
  on public.schedule_permissions
  for select
  to authenticated
  using (
    owner_id = auth.uid()
    or viewer_id = auth.uid()
    or viewer_id is null
  );

drop policy if exists "schedule_permissions_insert_owner" on public.schedule_permissions;
create policy "schedule_permissions_insert_owner"
  on public.schedule_permissions
  for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "schedule_permissions_update_owner" on public.schedule_permissions;
create policy "schedule_permissions_update_owner"
  on public.schedule_permissions
  for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "schedule_permissions_delete_owner" on public.schedule_permissions;
create policy "schedule_permissions_delete_owner"
  on public.schedule_permissions
  for delete
  to authenticated
  using (owner_id = auth.uid());

-- 8. Actualizar políticas SELECT de courses y course_sessions para respetar full_detail
drop policy if exists "courses_own_all" on public.courses;
drop policy if exists "courses_select_own_or_shared" on public.courses;
drop policy if exists "courses_insert_own" on public.courses;
drop policy if exists "courses_update_own" on public.courses;
drop policy if exists "courses_delete_own" on public.courses;

create policy "courses_select_own_or_shared"
  on public.courses
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.schedule_permissions sp
      where sp.owner_id = courses.user_id
        and sp.access_level = 'full_detail'
        and (sp.viewer_id = auth.uid() or sp.viewer_id is null)
    )
  );

create policy "courses_insert_own"
  on public.courses
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "courses_update_own"
  on public.courses
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "courses_delete_own"
  on public.courses
  for delete
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "course_sessions_own_all" on public.course_sessions;
drop policy if exists "course_sessions_select_own_or_shared" on public.course_sessions;
drop policy if exists "course_sessions_insert_own" on public.course_sessions;
drop policy if exists "course_sessions_update_own" on public.course_sessions;
drop policy if exists "course_sessions_delete_own" on public.course_sessions;

create policy "course_sessions_select_own_or_shared"
  on public.course_sessions
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.schedule_permissions sp
      where sp.owner_id = course_sessions.user_id
        and sp.access_level = 'full_detail'
        and (sp.viewer_id = auth.uid() or sp.viewer_id is null)
    )
  );

create policy "course_sessions_insert_own"
  on public.course_sessions
  for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "course_sessions_update_own"
  on public.course_sessions
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "course_sessions_delete_own"
  on public.course_sessions
  for delete
  to authenticated
  using (user_id = auth.uid());

-- 9. Función SECURITY DEFINER para consultar horario compartido respetando busy_only vs full_detail
create or replace function public.get_shared_schedule(target_user_id uuid)
returns table (
  day_of_week smallint,
  start_time time,
  end_time time,
  label text,
  room text,
  color text,
  access_level text
)
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_viewer_id uuid := auth.uid();
  v_access text;
begin
  if v_viewer_id is null then
    return;
  end if;

  if target_user_id = v_viewer_id then
    v_access := 'full_detail';
  else
    -- Priorizar permiso específico para el usuario sobre el permiso grupal (viewer_id IS NULL)
    select sp.access_level
    into v_access
    from public.schedule_permissions sp
    where sp.owner_id = target_user_id
      and (sp.viewer_id = v_viewer_id or sp.viewer_id is null)
    order by (sp.viewer_id is not null) desc
    limit 1;
  end if;

  if v_access is null then
    return;
  end if;

  if v_access = 'busy_only' then
    return query
    select
      cs.day_of_week,
      cs.start_time,
      cs.end_time,
      'Ocupado'::text as label,
      ''::text as room,
      '#64748B'::text as color,
      'busy_only'::text as access_level
    from public.course_sessions cs
    join public.courses c on c.id = cs.course_id
    where cs.user_id = target_user_id
      and c.is_finished = false
    order by cs.day_of_week, cs.start_time;
  else
    return query
    select
      cs.day_of_week,
      cs.start_time,
      cs.end_time,
      c.name as label,
      cs.room,
      c.color,
      'full_detail'::text as access_level
    from public.course_sessions cs
    join public.courses c on c.id = cs.course_id
    where cs.user_id = target_user_id
      and c.is_finished = false
    order by cs.day_of_week, cs.start_time;
  end if;
end;
$$;

-- 10. Permisos explícitos para roles de Supabase
grant select, insert, update, delete on table public.events to authenticated;
grant select, insert, update, delete on table public.event_participants to authenticated;
grant select, insert, update, delete on table public.schedule_permissions to authenticated;

grant all privileges on table public.events to service_role;
grant all privileges on table public.event_participants to service_role;
grant all privileges on table public.schedule_permissions to service_role;

grant execute on function public.get_shared_schedule(uuid) to authenticated;

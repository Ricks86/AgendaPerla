-- ============================================================================
-- AgendaPerla — Sprint 2: Módulo Académico y Agenda 7 Días
-- Migración: 002_sprint2_academic.sql
-- ============================================================================

-- 1. Tabla de Ramos / Asignaturas (courses)
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  color text not null default '#10B981',
  professor text not null default '',
  details text not null default '',
  is_finished boolean not null default false,
  has_substitutive boolean not null default false,
  substitutive_grade numeric(3,1) check (
    substitutive_grade is null or (substitutive_grade >= 1.0 and substitutive_grade <= 7.0)
  ),
  has_exam boolean not null default false,
  exam_weight int not null default 40 check (exam_weight between 1 and 99),
  exam_grade numeric(3,1) check (
    exam_grade is null or (exam_grade >= 1.0 and exam_grade <= 7.0)
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_courses_user_id on public.courses(user_id);

drop trigger if exists trg_courses_updated_at on public.courses;
create trigger trg_courses_updated_at
  before update on public.courses
  for each row
  execute function public.handle_updated_at();

-- 2. Tabla de Bloques Semanales (course_sessions, 7 días: 1..7)
create table if not exists public.course_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time time not null,
  end_time time not null,
  room text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_course_sessions_user_id on public.course_sessions(user_id);
create index if not exists idx_course_sessions_course_id on public.course_sessions(course_id);

-- 3. Tabla de Evaluaciones (evaluations)
create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  date date not null,
  time time not null default '08:30',
  notes text not null default '',
  weight int not null default 25 check (weight between 1 and 100),
  grade numeric(3,1) check (
    grade is null or (grade >= 1.0 and grade <= 7.0)
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_evaluations_user_id on public.evaluations(user_id);
create index if not exists idx_evaluations_course_id on public.evaluations(course_id);

drop trigger if exists trg_evaluations_updated_at on public.evaluations;
create trigger trg_evaluations_updated_at
  before update on public.evaluations
  for each row
  execute function public.handle_updated_at();

-- 4. Row Level Security (RLS)
alter table public.courses enable row level security;
alter table public.course_sessions enable row level security;
alter table public.evaluations enable row level security;

-- Políticas de courses
drop policy if exists "courses_own_all" on public.courses;
create policy "courses_own_all"
  on public.courses
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Políticas de course_sessions
drop policy if exists "course_sessions_own_all" on public.course_sessions;
create policy "course_sessions_own_all"
  on public.course_sessions
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Políticas de evaluations
drop policy if exists "evaluations_own_all" on public.evaluations;
create policy "evaluations_own_all"
  on public.evaluations
  for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 5. Permisos explícitos para los roles de Supabase
grant select, insert, update, delete on table public.courses to authenticated;
grant select, insert, update, delete on table public.course_sessions to authenticated;
grant select, insert, update, delete on table public.evaluations to authenticated;

grant all privileges on table public.courses to service_role;
grant all privileges on table public.course_sessions to service_role;
grant all privileges on table public.evaluations to service_role;

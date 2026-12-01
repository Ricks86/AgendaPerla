-- ============================================================================
-- AgendaPerla — Sprint 1: Fundación, Auth Privado y Sistema de Temas
-- Migración: 001_sprint1_auth_themes.sql
-- ============================================================================

-- 1. Función reutilizable para actualizar updated_at automáticamente
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Tabla de perfiles de usuario (vinculada a auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text not null,
  avatar_url text,
  role text not null default 'member' check (role in ('admin', 'member')),
  theme_preference text not null default 'pastel-green' check (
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
      'sunset-synthwave'
    )
  ),
  is_dark_mode boolean not null default false,
  pin_enabled boolean not null default false,
  pin_hash text,
  email_notifications boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.handle_updated_at();

-- Evitar que un usuario autenticado cambie su propio role desde el cliente
create or replace function public.prevent_role_self_escalation()
returns trigger
language plpgsql
as $$
begin
  if current_setting('role', true) <> 'service_role' and new.role is distinct from old.role then
    raise exception 'No tienes permisos para modificar el rol de usuario.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_prevent_role_escalation on public.profiles;
create trigger trg_profiles_prevent_role_escalation
  before update on public.profiles
  for each row
  execute function public.prevent_role_self_escalation();

-- 3. Tabla de configuración del grupo (solo accesible vía Service Role)
create table if not exists public.group_settings (
  id int primary key default 1 check (id = 1),
  invite_code_hash text not null default '',
  max_members int not null default 15 check (max_members > 0 and max_members <= 50),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_group_settings_updated_at on public.group_settings;
create trigger trg_group_settings_updated_at
  before update on public.group_settings
  for each row
  execute function public.handle_updated_at();

-- 4. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.group_settings enable row level security;

-- Lectura de perfiles para usuarios autenticados del grupo
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles
  for select
  to authenticated
  using (true);

-- Actualización solo del propio perfil (auth.uid() = id)
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Nota: INSERT/DELETE en profiles y cualquier acceso a group_settings
-- se realizan exclusivamente mediante SUPABASE_SERVICE_ROLE_KEY en API Routes.
-- Al no definir políticas en group_settings, queda completamente bloqueada al cliente.

-- 5. Permisos explícitos de esquema y tablas para los roles de Supabase
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on table public.profiles to service_role;
grant all privileges on table public.group_settings to service_role;
grant select, update on table public.profiles to authenticated;
revoke all on table public.group_settings from anon, authenticated;

-- 6. Seed inicial seguro de group_settings (sin exponer el código en texto plano)
-- Si invite_code_hash queda vacío (''), POST /api/auth/register lo inicializará
-- automáticamente usando SHA-256 de INITIAL_INVITE_CODE en el primer registro.
insert into public.group_settings (id, invite_code_hash, max_members)
values (1, '', 15)
on conflict (id) do nothing;

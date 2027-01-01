-- ============================================================================
-- Year One — Complete Admin Dashboard, RBAC, CMS, Announcements & Audit Logs
-- Migration: 0003_admin_dashboard.sql
-- Free-tier platform (no billing/subscriptions/payments).
-- Safe to run idempotently on top of 0001 and 0002.
-- ============================================================================

-- 1. EXTEND PROFILES WITH RBAC ROLE & ACCOUNT STATUS
alter table public.profiles
  add column if not exists role text not null default 'USER'
    check (role in ('USER', 'SUPPORT', 'ADMIN', 'SUPER_ADMIN'));

alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended'));

alter table public.profiles
  add column if not exists suspended_reason text;

alter table public.profiles
  add column if not exists suspended_at timestamptz;

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_status on public.profiles (account_status);
create index if not exists idx_profiles_created on public.profiles (created_at desc);

-- CRITICAL SECURITY TRIGGER:
-- Prevent ANY client-side user (role 'authenticated' or 'anon') from escalating
-- their own role or lifting their own suspension via direct PostgREST updates.
-- Only service_role / postgres superuser can modify these columns.
create or replace function public.protect_profile_admin_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    if new.role is distinct from old.role then
      raise exception 'Forbidden: role cannot be modified directly.';
    end if;
    if new.account_status is distinct from old.account_status
       or new.suspended_reason is distinct from old.suspended_reason
       or new.suspended_at is distinct from old.suspended_at then
      raise exception 'Forbidden: account status cannot be modified directly.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_admin_fields on public.profiles;
create trigger trg_protect_profile_admin_fields
  before update on public.profiles
  for each row execute function public.protect_profile_admin_fields();

-- Also ensure newly inserted profiles ALWAYS default to role='USER' from client requests
create or replace function public.enforce_default_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    new.role := 'USER';
    new.account_status := 'active';
    new.suspended_reason := null;
    new.suspended_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_default_profile_role on public.profiles;
create trigger trg_enforce_default_profile_role
  before insert on public.profiles
  for each row execute function public.enforce_default_profile_role();

-- 2. EXTEND CHALLENGE TEMPLATES & ACHIEVEMENT DEFINITIONS FOR ADMIN CMS
alter table public.challenge_templates
  add column if not exists status text not null default 'published'
    check (status in ('draft', 'published'));

alter table public.challenge_templates
  add column if not exists cover_image_url text;

alter table public.challenge_templates
  add column if not exists is_system boolean not null default false;

alter table public.achievement_definitions
  add column if not exists enabled boolean not null default true;

alter table public.achievement_definitions
  add column if not exists featured boolean not null default false;

alter table public.achievement_definitions
  add column if not exists icon_url text;

alter table public.achievement_definitions
  add column if not exists updated_at timestamptz not null default now();

-- 3. IMMUTABLE ADMIN AUDIT LOGS
create table if not exists public.admin_audit_logs (
  id text primary key,
  actor_id uuid references auth.users (id) on delete set null,
  actor_email text not null default '',
  actor_role text not null,
  action text not null,
  target_entity text not null,
  target_id text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_audit_created on public.admin_audit_logs (created_at desc);
create index if not exists idx_admin_audit_action on public.admin_audit_logs (action);
create index if not exists idx_admin_audit_actor on public.admin_audit_logs (actor_id);

-- Immutability safeguard: forbid UPDATE/DELETE on audit logs
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Audit logs are immutable and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_audit_logs_immutable_update on public.admin_audit_logs;
create trigger trg_audit_logs_immutable_update
  before update on public.admin_audit_logs
  for each row execute function public.prevent_audit_log_mutation();

drop trigger if exists trg_audit_logs_immutable_delete on public.admin_audit_logs;
create trigger trg_audit_logs_immutable_delete
  before delete on public.admin_audit_logs
  for each row execute function public.prevent_audit_log_mutation();

-- 4. APPLICATION SETTINGS (Singleton; NO secrets stored here)
create table if not exists public.app_settings (
  id text primary key default 'default' check (id = 'default'),
  app_name text not null default 'Year One',
  tagline text not null default 'Make Every Day Count.',
  logo_url text,
  registration_enabled boolean not null default true,
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'We are performing scheduled maintenance. Please check back shortly.',
  default_timezone text not null default 'Africa/Addis_Ababa',
  featured_challenge_ids jsonb not null default '[]'::jsonb,
  homepage_banner jsonb not null default '{"enabled":false,"text":"","href":""}'::jsonb,
  notification_defaults jsonb not null default '{"dailyReminder":false,"emailWelcome":true,"defaultChannel":"email"}'::jsonb,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values ('default') on conflict (id) do nothing;

drop trigger if exists app_settings_updated_at on public.app_settings;
create trigger app_settings_updated_at
  before update on public.app_settings
  for each row execute function public.handle_updated_at();

-- 5. SITE CONTENT (Announcements, FAQs, Motivational, Onboarding, Help, Banners, Categories)
create table if not exists public.site_content (
  id text primary key,
  type text not null check (type in ('announcement', 'faq', 'motivational', 'onboarding', 'help', 'banner', 'category')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'published')),
  sort_order integer not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_site_content_type_status on public.site_content (type, status, sort_order);

drop trigger if exists site_content_updated_at on public.site_content;
create trigger site_content_updated_at
  before update on public.site_content
  for each row execute function public.handle_updated_at();

-- 6. ADMIN ANNOUNCEMENTS / BULK NOTIFICATION HISTORY
create table if not exists public.admin_announcements (
  id text primary key,
  title text not null check (char_length(title) between 1 and 160),
  message text not null,
  channel text not null check (channel in ('in_app', 'email', 'sms', 'multi')),
  target_scope text not null check (target_scope in ('all', 'user', 'group', 'challenge')),
  target_id text,
  target_count integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sent', 'failed')),
  idempotency_key text unique,
  scheduled_for timestamptz,
  sent_at timestamptz,
  stats jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_announcements_created on public.admin_announcements (created_at desc);

-- 7. PERFORMANCE INDEXES FOR ADMIN OVERVIEW AGGREGATIONS
create index if not exists idx_activities_date on public.activities (date);
create index if not exists idx_habit_logs_date on public.habit_logs (date);
create index if not exists idx_challenge_logs_date on public.challenge_logs (date);

-- 8. ROW LEVEL SECURITY
alter table public.admin_audit_logs enable row level security;
alter table public.app_settings enable row level security;
alter table public.site_content enable row level security;
alter table public.admin_announcements enable row level security;

-- NO client SELECT/INSERT/UPDATE/DELETE policies on admin_audit_logs or admin_announcements:
-- Strictly accessed via server-side RBAC-validated API routes using service_role.

drop policy if exists "app_settings_public_read" on public.app_settings;
create policy "app_settings_public_read" on public.app_settings
  for select using (true);

drop policy if exists "site_content_published_read" on public.site_content;
create policy "site_content_published_read" on public.site_content
  for select using (status = 'published');

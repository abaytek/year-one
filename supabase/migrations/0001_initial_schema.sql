-- ============================================================================
-- Year One — Complete Supabase PostgreSQL Schema & Row Level Security
-- Migration: 0001_initial_schema.sql
-- Preserves existing Firestore entity structures & IDs (text IDs for legacy compat)
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger for automatic updated_at
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES (1:1 with auth.users)
-- ============================================================================
create table if not exists public.profiles (
  uid uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  display_name text not null default 'User',
  photo_url text,
  onboarding_completed boolean not null default false,
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Auto-create profile row on Supabase Auth signup (safe & idempotent)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (uid, email, display_name, photo_url, email_verified)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, 'user@local'), '@', 1)
    ),
    new.raw_user_meta_data ->> 'avatar_url',
    new.email_confirmed_at is not null
  )
  on conflict (uid) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. USER SETTINGS (1:1 per user)
-- ============================================================================
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  id text not null default 'default',
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  timezone text not null default 'UTC',
  date_format text not null default 'MMM d, yyyy'
    check (date_format in ('MMM d, yyyy', 'yyyy-MM-dd', 'dd/MM/yyyy', 'MM/dd/yyyy')),
  time_format text not null default '12h' check (time_format in ('12h', '24h')),
  locale text not null default 'en-US',
  week_start_day smallint not null default 1 check (week_start_day in (0, 1)),
  active_year integer not null default 2027 check (active_year between 2000 and 2100),
  tagline text not null default 'Small daily execution compounds into lasting results.',
  custom_activity_types jsonb not null default '[]'::jsonb,
  scoring jsonb not null default '{}'::jsonb,
  rest_days jsonb not null default '[]'::jsonb,
  rest_weekdays jsonb not null default '[]'::jsonb,
  notifications jsonb not null default '{}'::jsonb,
  widgets jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 3. CATEGORIES
-- ============================================================================
create table if not exists public.categories (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  color text not null default '#7775F5',
  description text default '',
  icon text default '',
  sort_order numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_categories_user on public.categories (user_id, sort_order);

create trigger categories_updated_at
  before update on public.categories
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 4. GOALS & MILESTONES
-- ============================================================================
create table if not exists public.goals (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 140),
  description text not null default '',
  category_id text references public.categories (id) on delete set null,
  icon text default 'target',
  color text default '#7775F5',
  type text not null check (type in ('numeric', 'percentage', 'boolean', 'counter', 'financial', 'project', 'custom')),
  unit text not null default '',
  start_value numeric not null default 0,
  target_value numeric not null default 0,
  current_value numeric not null default 0,
  start_date date not null,
  deadline date not null,
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'active' check (status in ('active', 'completed', 'paused', 'archived')),
  notes text default '',
  sort_order numeric not null default 0,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_goals_user on public.goals (user_id, status, sort_order);

create trigger goals_updated_at
  before update on public.goals
  for each row execute function public.handle_updated_at();

create table if not exists public.milestones (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id text not null references public.goals (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text default '',
  due_date text not null default '',
  target_value numeric,
  completed boolean not null default false,
  completed_at timestamptz,
  sort_order numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_milestones_user_goal on public.milestones (user_id, goal_id, due_date);

create trigger milestones_updated_at
  before update on public.milestones
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. ACTIVITIES, DAILY ENTRIES & TEMPLATES
-- ============================================================================
create table if not exists public.activities (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text default '',
  goal_id text references public.goals (id) on delete set null,
  category_id text references public.categories (id) on delete set null,
  activity_type text default '',
  date date not null,
  scheduled_time text default '',
  duration_minutes integer not null default 0 check (duration_minutes between 0 and 1440),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  weight numeric not null default 1 check (weight between 0 and 1000),
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed', 'skipped')),
  repeat text not null default 'none' check (repeat in ('none', 'daily', 'weekdays', 'weekly')),
  sort_order numeric,
  notes text default '',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_activities_user_date on public.activities (user_id, date, sort_order);

create trigger activities_updated_at
  before update on public.activities
  for each row execute function public.handle_updated_at();

create table if not exists public.daily_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  date date not null,
  is_rest_day boolean not null default false,
  daily_target numeric not null default 5,
  completed_count integer not null default 0,
  total_count integer not null default 0,
  skipped_count integer not null default 0,
  score numeric not null default 0,
  completion_percent numeric not null default 0 check (completion_percent between 0 and 100),
  intensity_level smallint not null default 0 check (intensity_level between 0 and 4),
  priorities jsonb not null default '[]'::jsonb,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);
create index if not exists idx_daily_entries_user_date on public.daily_entries (user_id, date);

create trigger daily_entries_updated_at
  before update on public.daily_entries
  for each row execute function public.handle_updated_at();

create table if not exists public.activity_templates (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 140),
  description text default '',
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_activity_templates_user on public.activity_templates (user_id);

create trigger activity_templates_updated_at
  before update on public.activity_templates
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. HABITS & HABIT LOGS
-- ============================================================================
create table if not exists public.habits (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 140),
  description text default '',
  goal_id text references public.goals (id) on delete set null,
  category_id text references public.categories (id) on delete set null,
  color text not null default '#35B879',
  frequency text not null default 'daily'
    check (frequency in ('daily', 'weekdays', 'weekly', 'custom_interval')),
  weekdays integer[] default '{1,2,3,4,5}',
  weekly_target numeric default 3,
  interval_days integer default 2 check (interval_days between 1 and 366),
  target_per_day numeric not null default 1,
  unit text default '',
  reminder_time text default '',
  start_date date not null,
  end_date date,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_habits_user on public.habits (user_id, archived);

create trigger habits_updated_at
  before update on public.habits
  for each row execute function public.handle_updated_at();

create table if not exists public.habit_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  habit_id text not null references public.habits (id) on delete cascade,
  date date not null,
  completed boolean not null default false,
  value numeric not null default 0,
  note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, habit_id, date)
);
create index if not exists idx_habit_logs_user_date on public.habit_logs (user_id, date);

create trigger habit_logs_updated_at
  before update on public.habit_logs
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 7. CHALLENGES (Templates, Instances, Daily Progress Logs)
-- ============================================================================
create table if not exists public.challenge_templates (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 140),
  description text not null default '',
  icon text not null default 'trophy',
  color text not null default '#8B5CF6',
  duration_days integer not null check (duration_days between 1 and 366),
  category text not null
    check (category in ('fitness', 'productivity', 'discipline', 'learning', 'mindfulness', 'custom')),
  difficulty text not null
    check (difficulty in ('beginner', 'intermediate', 'advanced', 'extreme')),
  is_built_in boolean not null default false,
  is_official_rules boolean default false,
  adaptation_label text,
  featured boolean default false,
  popular boolean default false,
  recommended boolean default false,
  objectives jsonb not null default '[]'::jsonb,
  rules jsonb not null default '[]'::jsonb,
  preparation jsonb not null default '[]'::jsonb,
  safety_note text,
  completion_criteria text not null default '',
  missed_day_policy text not null
    check (missed_day_policy in ('restart_day_1', 'continue', 'pause', 'limited_misses', 'custom')),
  max_missed_days integer,
  custom_policy_note text,
  allow_rest_days boolean not null default false,
  rest_days_per_week integer,
  requirements jsonb not null default '[]'::jsonb,
  milestones jsonb not null default '[]'::jsonb,
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_challenge_templates_user on public.challenge_templates (user_id);

create trigger challenge_templates_updated_at
  before update on public.challenge_templates
  for each row execute function public.handle_updated_at();

create table if not exists public.challenges (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  template_id text not null,
  name text not null,
  description text not null default '',
  icon text not null default 'trophy',
  color text not null default '#8B5CF6',
  category text not null,
  difficulty text not null,
  duration_days integer not null check (duration_days between 1 and 366),
  is_official_rules boolean default false,
  adaptation_label text,
  objectives jsonb not null default '[]'::jsonb,
  rules jsonb not null default '[]'::jsonb,
  safety_note text,
  completion_criteria text not null default '',
  missed_day_policy text not null,
  max_missed_days integer,
  custom_policy_note text,
  allow_rest_days boolean not null default false,
  rest_days_per_week integer,
  requirements jsonb not null default '[]'::jsonb,
  milestones jsonb not null default '[]'::jsonb,
  habit_links jsonb not null default '{}'::jsonb,
  start_date date not null,
  estimated_end_date date not null,
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'archived')),
  attempt_number integer not null default 1 check (attempt_number >= 1),
  attempts jsonb not null default '[]'::jsonb,
  reminders_enabled boolean not null default true,
  reminder_time text not null default '',
  notifications_enabled boolean not null default true,
  celebrated_milestones jsonb not null default '[]'::jsonb,
  commitment_confirmed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_challenges_user_status on public.challenges (user_id, status);

create trigger challenges_updated_at
  before update on public.challenges
  for each row execute function public.handle_updated_at();

create table if not exists public.challenge_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  challenge_id text not null references public.challenges (id) on delete cascade,
  attempt_number integer not null check (attempt_number >= 1),
  date date not null,
  day_number integer not null check (day_number between 1 and 366),
  status text not null check (status in ('in_progress', 'completed', 'missed', 'rest')),
  completion_percent numeric not null default 0 check (completion_percent between 0 and 100),
  entries jsonb not null default '{}'::jsonb,
  day_note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, challenge_id, attempt_number, date)
);
create index if not exists idx_challenge_logs_user_ch on public.challenge_logs (user_id, challenge_id, attempt_number, date);

create trigger challenge_logs_updated_at
  before update on public.challenge_logs
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 8. JOURNAL ENTRIES
-- ============================================================================
create table if not exists public.journal_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  date date not null,
  title text default '',
  goal_id text references public.goals (id) on delete set null,
  free_writing text not null default '',
  achievements text not null default '',
  lessons_learned text not null default '',
  tomorrow_priorities text not null default '',
  mood text check (mood is null or mood in ('great', 'good', 'neutral', 'low', 'rough')),
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists idx_journal_entries_user_date on public.journal_entries (user_id, date desc);

create trigger journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 9. NOTIFICATIONS & DELIVERY LOGS
-- ============================================================================
create table if not exists public.notifications (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  message text not null default '',
  type text not null default 'info' check (type in ('info', 'success', 'milestone', 'reminder')),
  read boolean not null default false,
  href text default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications (user_id, created_at desc);

create table if not exists public.notification_logs (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null check (channel in ('email', 'sms')),
  category text not null check (category in (
    'welcome', 'verification', 'password_reset', 'security', 'otp',
    'habit_reminder', 'challenge_reminder', 'daily_summary', 'weekly_summary',
    'milestone', 'test'
  )),
  status text not null check (status in ('sent', 'failed', 'pending')),
  recipient_masked text not null,
  provider_message_id text,
  idempotency_key text,
  error_summary text,
  created_at timestamptz not null default now()
);
create index if not exists idx_notification_logs_user on public.notification_logs (user_id, created_at desc);

-- ============================================================================
-- 10. ROW LEVEL SECURITY (Strict per-user isolation on every table)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.categories enable row level security;
alter table public.goals enable row level security;
alter table public.milestones enable row level security;
alter table public.activities enable row level security;
alter table public.daily_entries enable row level security;
alter table public.activity_templates enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.challenge_templates enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_logs enable row level security;
alter table public.journal_entries enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_logs enable row level security;

-- Profiles
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = uid);
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = uid);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = uid) with check (auth.uid() = uid);
create policy "profiles_delete_own" on public.profiles for delete using (auth.uid() = uid);

-- User settings
create policy "settings_select_own" on public.user_settings for select using (auth.uid() = user_id);
create policy "settings_insert_own" on public.user_settings for insert with check (auth.uid() = user_id);
create policy "settings_update_own" on public.user_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "settings_delete_own" on public.user_settings for delete using (auth.uid() = user_id);

-- Standard user-owned tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'categories', 'goals', 'milestones', 'activities', 'daily_entries',
    'activity_templates', 'habits', 'habit_logs', 'challenges',
    'challenge_logs', 'journal_entries', 'notifications', 'notification_logs'
  ]
  loop
    execute format('create policy %I on public.%I for select using (auth.uid() = user_id)', tbl || '_select_own', tbl);
    execute format('create policy %I on public.%I for insert with check (auth.uid() = user_id)', tbl || '_insert_own', tbl);
    execute format('create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl || '_update_own', tbl);
    execute format('create policy %I on public.%I for delete using (auth.uid() = user_id)', tbl || '_delete_own', tbl);
  end loop;
end $$;

-- Challenge templates (owner-scoped CRUD; allow reading explicitly public templates)
create policy "challenge_templates_select" on public.challenge_templates
  for select using (auth.uid() = user_id or visibility = 'public');
create policy "challenge_templates_insert_own" on public.challenge_templates
  for insert with check (auth.uid() = user_id);
create policy "challenge_templates_update_own" on public.challenge_templates
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "challenge_templates_delete_own" on public.challenge_templates
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- 11. SUPABASE STORAGE (Private bucket for challenge photos & attachments)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('user-uploads', 'user-uploads', false)
on conflict (id) do nothing;

create policy "user_uploads_select_own" on storage.objects
  for select using (bucket_id = 'user-uploads' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "user_uploads_insert_own" on storage.objects
  for insert with check (bucket_id = 'user-uploads' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "user_uploads_update_own" on storage.objects
  for update using (bucket_id = 'user-uploads' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "user_uploads_delete_own" on storage.objects
  for delete using (bucket_id = 'user-uploads' and auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================================================
-- 12. RPC: Delete full user account data before auth user deletion
-- ============================================================================
create or replace function public.delete_my_workspace()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  delete from public.notification_logs where user_id = v_uid;
  delete from public.notifications where user_id = v_uid;
  delete from public.journal_entries where user_id = v_uid;
  delete from public.challenge_logs where user_id = v_uid;
  delete from public.challenges where user_id = v_uid;
  delete from public.challenge_templates where user_id = v_uid;
  delete from public.habit_logs where user_id = v_uid;
  delete from public.habits where user_id = v_uid;
  delete from public.activity_templates where user_id = v_uid;
  delete from public.daily_entries where user_id = v_uid;
  delete from public.activities where user_id = v_uid;
  delete from public.milestones where user_id = v_uid;
  delete from public.goals where user_id = v_uid;
  delete from public.categories where user_id = v_uid;
  delete from public.user_settings where user_id = v_uid;
  delete from public.profiles where uid = v_uid;
end;
$$;

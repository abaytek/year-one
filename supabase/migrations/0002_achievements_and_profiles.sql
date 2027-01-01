-- ============================================================================
-- Year One — Achievements, Certificates, Social Sharing & Public Profiles
-- Migration: 0002_achievements_and_profiles.sql
-- Safe to run idempotently on top of 0001_initial_schema.sql
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper to mint unguessable URL-safe tokens
create or replace function public.generate_public_token(prefix text default 'ach')
returns text
language sql
volatile
as $$
  select prefix || '_' || encode(gen_random_bytes(12), 'hex');
$$;

-- ============================================================================
-- 1. ACHIEVEMENT DEFINITIONS (Catalog — public read, extensible)
-- ============================================================================
create table if not exists public.achievement_definitions (
  id text primary key,
  name text not null,
  description text not null,
  category text not null
    check (category in ('challenges', 'habits', 'consistency', 'productivity', 'learning')),
  icon text not null default 'trophy',
  rarity text not null default 'common'
    check (rarity in ('common', 'rare', 'epic', 'legendary')),
  theme text not null default 'indigo',
  condition_summary text not null default '',
  target_value numeric not null default 1,
  metric_key text not null default '',
  default_shareable boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 2. USER ACHIEVEMENTS (Deduplicated unlocked badges per user)
-- ============================================================================
create table if not exists public.user_achievements (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null references public.achievement_definitions (id) on delete cascade,
  public_id text not null unique default public.generate_public_token('yoa'),
  status text not null default 'verified' check (status in ('verified', 'revoked')),
  is_public boolean not null default false,
  context jsonb not null default '{}'::jsonb,
  unlocked_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);
create index if not exists idx_user_achievements_user on public.user_achievements (user_id, unlocked_at desc);
create index if not exists idx_user_achievements_public_id on public.user_achievements (public_id);

drop trigger if exists user_achievements_updated_at on public.user_achievements;
create trigger user_achievements_updated_at
  before update on public.user_achievements
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 3. CHALLENGE COMPLETION CERTIFICATES (Issued only after verified completion)
-- ============================================================================
create table if not exists public.challenge_certificates (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  challenge_id text not null references public.challenges (id) on delete cascade,
  attempt_number integer not null default 1 check (attempt_number >= 1),
  certificate_code text not null unique default public.generate_public_token('yoc'),
  challenge_name text not null,
  challenge_icon text not null default 'trophy',
  challenge_color text not null default '#8B5CF6',
  duration_days integer not null check (duration_days >= 1),
  completed_days integer not null check (completed_days >= 1),
  rest_days integer not null default 0 check (rest_days >= 0),
  missed_days integer not null default 0 check (missed_days >= 0),
  start_date date not null,
  completion_date date not null,
  status text not null default 'verified' check (status in ('verified', 'revoked')),
  is_public boolean not null default false,
  issued_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, challenge_id, attempt_number)
);
create index if not exists idx_challenge_certificates_user on public.challenge_certificates (user_id, issued_at desc);
create index if not exists idx_challenge_certificates_code on public.challenge_certificates (certificate_code);

drop trigger if exists challenge_certificates_updated_at on public.challenge_certificates;
create trigger challenge_certificates_updated_at
  before update on public.challenge_certificates
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 4. PUBLIC USER PROFILES (Opt-in consistency profile at /u/[username])
-- ============================================================================
create table if not exists public.public_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username is null or username ~ '^[a-z0-9][a-z0-9_-]{2,29}$'),
  display_name text not null default '',
  bio text not null default '' check (char_length(bio) <= 280),
  avatar_url text,
  enabled boolean not null default false,
  show_completed_challenges boolean not null default true,
  show_active_challenges boolean not null default false,
  show_contribution_graph boolean not null default true,
  show_streaks boolean not null default true,
  show_achievements boolean not null default true,
  featured_achievement_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_public_profiles_username on public.public_profiles (username) where enabled = true;

drop trigger if exists public_profiles_updated_at on public.public_profiles;
create trigger public_profiles_updated_at
  before update on public.public_profiles
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 5. ACHIEVEMENT PREFERENCES
-- ============================================================================
create table if not exists public.achievement_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  celebrations_enabled boolean not null default true,
  default_shareable boolean not null default false,
  default_card_template text not null default 'premium_gradient'
    check (default_card_template in (
      'premium_gradient', 'minimal_dark', 'minimal_light', 'certificate',
      'instagram_story', 'instagram_square', 'landscape', 'linkedin'
    )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists achievement_preferences_updated_at on public.achievement_preferences;
create trigger achievement_preferences_updated_at
  before update on public.achievement_preferences
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. ACHIEVEMENT SHARE LOGS
-- ============================================================================
create table if not exists public.achievement_shares (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('achievement', 'certificate', 'profile')),
  target_id text not null,
  channel text not null,
  template text,
  created_at timestamptz not null default now()
);
create index if not exists idx_achievement_shares_user on public.achievement_shares (user_id, created_at desc);

-- ============================================================================
-- 7. ROW LEVEL SECURITY
-- Note: Public /u/[username] and /verify/[id] pages query strictly via
-- server-side admin client and project ONLY explicitly opted-in public fields.
-- No anonymous direct SELECT is allowed on user-owned private tables.
-- ============================================================================
alter table public.achievement_definitions enable row level security;
alter table public.user_achievements enable row level security;
alter table public.challenge_certificates enable row level security;
alter table public.public_profiles enable row level security;
alter table public.achievement_preferences enable row level security;
alter table public.achievement_shares enable row level security;

drop policy if exists "achievement_definitions_read_all" on public.achievement_definitions;
create policy "achievement_definitions_read_all" on public.achievement_definitions
  for select using (true);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_achievements',
    'challenge_certificates',
    'public_profiles',
    'achievement_preferences',
    'achievement_shares'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', tbl || '_select_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_insert_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_update_own', tbl);
    execute format('drop policy if exists %I on public.%I', tbl || '_delete_own', tbl);
    execute format('create policy %I on public.%I for select using (auth.uid() = user_id)', tbl || '_select_own', tbl);
    execute format('create policy %I on public.%I for insert with check (auth.uid() = user_id)', tbl || '_insert_own', tbl);
    execute format('create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', tbl || '_update_own', tbl);
    execute format('create policy %I on public.%I for delete using (auth.uid() = user_id)', tbl || '_delete_own', tbl);
  end loop;
end $$;

-- ============================================================================
-- 8. UPDATE delete_my_workspace() TO INCLUDE NEW TABLES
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
  delete from public.achievement_shares where user_id = v_uid;
  delete from public.achievement_preferences where user_id = v_uid;
  delete from public.public_profiles where user_id = v_uid;
  delete from public.challenge_certificates where user_id = v_uid;
  delete from public.user_achievements where user_id = v_uid;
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

-- ============================================================================
-- 9. SEED ACHIEVEMENT DEFINITIONS (Idempotent)
-- ============================================================================
insert into public.achievement_definitions
  (id, name, description, category, icon, rarity, theme, condition_summary, target_value, metric_key, default_shareable, sort_order)
values
  -- CHALLENGES
  ('chg_first', 'Challenge Finisher', 'Completed your first verified challenge from start to finish.', 'challenges', 'trophy', 'common', 'indigo', 'Complete 1 challenge', 1, 'challengesCompleted', true, 10),
  ('chg_7d', '7-Day Sprint', 'Completed a verified 7-day challenge.', 'challenges', 'zap', 'common', 'indigo', 'Complete a 7+ day challenge', 7, 'maxChallengeDays', true, 20),
  ('chg_21d', 'Habit Architect', 'Completed a verified 21-day challenge.', 'challenges', 'layers', 'rare', 'violet', 'Complete a 21+ day challenge', 21, 'maxChallengeDays', true, 30),
  ('chg_30d', '30-Day Committed', 'Completed a verified 30-day challenge.', 'challenges', 'award', 'rare', 'violet', 'Complete a 30+ day challenge', 30, 'maxChallengeDays', true, 40),
  ('chg_75_hard', '75 Hard Legend', 'Conquered the strict 75 Hard challenge with zero missed days.', 'challenges', 'shield', 'legendary', 'gold', 'Complete 75 Hard strictly', 1, 'completed75Hard', true, 50),
  ('chg_100d', 'Centurion Challenger', 'Completed a verified 100-day challenge.', 'challenges', 'crown', 'legendary', 'gold', 'Complete a 100+ day challenge', 100, 'maxChallengeDays', true, 60),
  ('chg_multi', 'Serial Finisher', 'Completed 3 or more verified challenges.', 'challenges', 'medal', 'epic', 'emerald', 'Complete 3 challenges', 3, 'challengesCompleted', true, 70),
  -- HABITS
  ('hab_first_created', 'First Ritual', 'Created your very first habit to track.', 'habits', 'sparkles', 'common', 'emerald', 'Create 1 habit', 1, 'habitsCreated', false, 110),
  ('hab_first_done', 'Day One Check-In', 'Completed your first habit check-in.', 'habits', 'check-circle', 'common', 'emerald', 'Complete 1 habit check-in', 1, 'habitsCompletedTotal', false, 120),
  ('hab_streak_7', '7-Day Spark', 'Maintained a 7-day habit streak.', 'habits', 'flame', 'common', 'emerald', 'Reach a 7-day habit streak', 7, 'longestHabitStreak', true, 130),
  ('hab_streak_14', 'Two-Week Momentum', 'Maintained a 14-day habit streak.', 'habits', 'flame', 'common', 'indigo', 'Reach a 14-day habit streak', 14, 'longestHabitStreak', true, 140),
  ('hab_streak_30', '30-Day Discipline', 'Maintained a 30-day habit streak.', 'habits', 'flame', 'rare', 'violet', 'Reach a 30-day habit streak', 30, 'longestHabitStreak', true, 150),
  ('hab_streak_60', '60-Day Ironclad', 'Maintained a 60-day habit streak.', 'habits', 'shield', 'epic', 'violet', 'Reach a 60-day habit streak', 60, 'longestHabitStreak', true, 160),
  ('hab_streak_100', '100-Day Unstoppable', 'Maintained a 100-day habit streak.', 'habits', 'crown', 'epic', 'gold', 'Reach a 100-day habit streak', 100, 'longestHabitStreak', true, 170),
  ('hab_streak_365', 'Full Year Mastery', 'Maintained a 365-day habit streak.', 'habits', 'crown', 'legendary', 'gold', 'Reach a 365-day habit streak', 365, 'longestHabitStreak', true, 180),
  -- CONSISTENCY
  ('con_week_tracked', 'First Week Logged', 'Recorded activity across 7 total days.', 'consistency', 'calendar', 'common', 'indigo', 'Track 7 active days', 7, 'totalActiveDays', false, 210),
  ('con_days_30', 'Month of Action', 'Recorded activity across 30 total days.', 'consistency', 'calendar-check', 'rare', 'indigo', 'Track 30 active days', 30, 'totalActiveDays', true, 220),
  ('con_days_100', '100 Days Showing Up', 'Recorded activity across 100 total days.', 'consistency', 'calendar-check', 'epic', 'violet', 'Track 100 active days', 100, 'totalActiveDays', true, 230),
  ('con_days_365', 'Year One Complete', 'Recorded activity across 365 total days.', 'consistency', 'star', 'legendary', 'gold', 'Track 365 active days', 365, 'totalActiveDays', true, 240),
  ('con_perfect_week', 'Perfect Week', 'Recorded meaningful execution 7 consecutive days.', 'consistency', 'check-square', 'rare', 'emerald', '7 consecutive active days', 7, 'longestActiveStreak', true, 250),
  ('con_perfect_month', 'Perfect Month', 'Stayed active every single day of a calendar month.', 'consistency', 'award', 'epic', 'gold', 'Complete a full active month', 1, 'perfectMonths', true, 260),
  -- PRODUCTIVITY
  ('prod_tasks_100', 'Century Executor', 'Completed 100 tracked tasks.', 'productivity', 'check-square', 'rare', 'indigo', 'Complete 100 tasks', 100, 'tasksCompleted', true, 310),
  ('prod_tasks_500', 'Relentless Builder', 'Completed 500 tracked tasks.', 'productivity', 'zap', 'epic', 'violet', 'Complete 500 tasks', 500, 'tasksCompleted', true, 320),
  ('prod_tasks_1000', '1,000 Club', 'Completed 1,000 tracked tasks.', 'productivity', 'crown', 'legendary', 'gold', 'Complete 1,000 tasks', 1000, 'tasksCompleted', true, 330),
  ('prod_goal_1', 'First Goal Achieved', 'Completed your first personal goal.', 'productivity', 'target', 'common', 'emerald', 'Complete 1 goal', 1, 'goalsCompleted', true, 340),
  ('prod_goal_10', 'Goal Crusher', 'Completed 10 personal goals.', 'productivity', 'target', 'epic', 'gold', 'Complete 10 goals', 10, 'goalsCompleted', true, 350),
  -- LEARNING
  ('lrn_streak_7', 'Curious Mind', 'Built a 7-day learning streak.', 'learning', 'book-open', 'common', 'indigo', '7-day learning streak', 7, 'longestLearningStreak', true, 410),
  ('lrn_streak_30', 'Deep Learner', 'Built a 30-day learning streak.', 'learning', 'book-open', 'epic', 'violet', '30-day learning streak', 30, 'longestLearningStreak', true, 420),
  ('lrn_hours_100', '100-Hour Scholar', 'Logged 100 hours of focused learning.', 'learning', 'graduation-cap', 'legendary', 'gold', 'Log 100 learning hours', 100, 'learningHours', true, 430)
on conflict (id) do nothing;

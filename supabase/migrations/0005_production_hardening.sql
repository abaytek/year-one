-- ============================================================================
-- YEAR ONE — Production Hardening: Shared Rate Limiting & Performance Indexes
-- Migration: 0005_production_hardening.sql
-- Safe to run idempotently on top of 0001–0004.
-- ============================================================================

-- 1. SHARED SERVERLESS RATE LIMIT STORE (service_role ONLY)
create table if not exists public.rate_limit_buckets (
  key text primary key,
  hits integer not null default 1,
  window_expires_at timestamptz not null
);
create index if not exists idx_rate_limit_expires on public.rate_limit_buckets (window_expires_at);

alter table public.rate_limit_buckets enable row level security;
-- Zero client policies: strictly accessed via service_role RPC below.

create or replace function public.check_rate_limit(
  p_key text,
  p_max integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_sec integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_expires timestamptz := v_now + make_interval(secs => greatest(p_window_seconds, 1));
  v_row public.rate_limit_buckets%rowtype;
begin
  -- Periodic opportunistic cleanup of expired buckets (bounded)
  if random() < 0.02 then
    delete from public.rate_limit_buckets where window_expires_at < v_now;
  end if;

  insert into public.rate_limit_buckets (key, hits, window_expires_at)
  values (p_key, 1, v_expires)
  on conflict (key) do update
    set hits = case
      when public.rate_limit_buckets.window_expires_at <= v_now then 1
      else public.rate_limit_buckets.hits + 1
    end,
    window_expires_at = case
      when public.rate_limit_buckets.window_expires_at <= v_now then v_expires
      else public.rate_limit_buckets.window_expires_at
    end
  returning * into v_row;

  if v_row.hits > p_max then
    allowed := false;
    retry_after_sec := greatest(1, ceil(extract(epoch from (v_row.window_expires_at - v_now)))::integer);
  else
    allowed := true;
    retry_after_sec := 0;
  end if;
  return next;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

-- 2. COMPOSITE PERFORMANCE INDEXES (Aligned with actual query patterns)
create index if not exists idx_activities_user_status_date
  on public.activities (user_id, status, date);

create index if not exists idx_habit_logs_user_completed_date
  on public.habit_logs (user_id, completed, date);

create index if not exists idx_challenge_logs_user_status_date
  on public.challenge_logs (user_id, status, date);

create index if not exists idx_challenges_template_status
  on public.challenges (template_id, status);

create index if not exists idx_user_achievements_def
  on public.user_achievements (achievement_id);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id, created_at desc)
  where read = false;

create index if not exists idx_profiles_last_login
  on public.profiles (last_login_at desc);

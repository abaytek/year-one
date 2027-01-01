-- ============================================================================
-- Year One — Enhanced Admin Settings, Banners, Seasonal Effects & Maintenance
-- Migration: 0004_seasonal_experience.sql
-- Consolidates into existing public.app_settings (no duplicate tables).
-- Safe to run idempotently on top of 0001–0003.
-- ============================================================================

alter table public.app_settings
  add column if not exists appearance jsonb not null default '{}'::jsonb;

alter table public.app_settings
  add column if not exists banners jsonb not null default '[]'::jsonb;

alter table public.app_settings
  add column if not exists seasonal_campaigns jsonb not null default '[]'::jsonb;

alter table public.app_settings
  add column if not exists effects jsonb not null default '{}'::jsonb;

alter table public.app_settings
  add column if not exists maintenance_config jsonb not null default '{}'::jsonb;

alter table public.app_settings
  add column if not exists draft_config jsonb;

alter table public.app_settings
  add column if not exists published_at timestamptz;

alter table public.app_settings
  add column if not exists version integer not null default 1;

-- Security note: public reads should go through /api/experience or server helpers
-- which NEVER expose draft_config. Restrict direct anonymous reads of app_settings
-- so unpublished drafts cannot be read by non-admin clients.
drop policy if exists "app_settings_public_read" on public.app_settings;
create policy "app_settings_public_read" on public.app_settings
  for select using (
    current_setting('request.jwt.claim.role', true) = 'service_role'
  );

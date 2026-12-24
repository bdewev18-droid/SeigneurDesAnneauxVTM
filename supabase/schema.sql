-- =============================================================================
-- Voyages en Terre du Milieu — Schéma Supabase (tables préfixées vtm_)
-- Exécutez ce script une fois dans Supabase > SQL Editor.
-- Compatible avec un projet Supabase partagé (aucun conflit avec d'autres apps).
-- =============================================================================

create table if not exists public.vtm_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Nouvelle Campagne',
  campaign_name text not null default 'Les Os d''Arnor',
  mode text not null default 'both' check (mode in ('board', 'deck', 'both')),
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Index pour charger rapidement les parties de l'utilisateur
create index if not exists vtm_sessions_user_updated_idx
  on public.vtm_sessions (user_id, updated_at desc);

-- Trigger de mise à jour automatique de updated_at
create or replace function public.vtm_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists vtm_sessions_updated_at on public.vtm_sessions;
create trigger vtm_sessions_updated_at
  before update on public.vtm_sessions
  for each row
  execute function public.vtm_set_updated_at();

-- Row Level Security (RLS) : chaque utilisateur accède uniquement à ses parties
alter table public.vtm_sessions enable row level security;

drop policy if exists "vtm_sessions_select_own" on public.vtm_sessions;
create policy "vtm_sessions_select_own"
  on public.vtm_sessions
  for select
  using (auth.uid() = user_id);

drop policy if exists "vtm_sessions_insert_own" on public.vtm_sessions;
create policy "vtm_sessions_insert_own"
  on public.vtm_sessions
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "vtm_sessions_update_own" on public.vtm_sessions;
create policy "vtm_sessions_update_own"
  on public.vtm_sessions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "vtm_sessions_delete_own" on public.vtm_sessions;
create policy "vtm_sessions_delete_own"
  on public.vtm_sessions
  for delete
  using (auth.uid() = user_id);

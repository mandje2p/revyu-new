-- Revyu - schéma multi-tenant (orgs) + profils + jeu roue + tracking
-- À exécuter via Supabase CLI migrations ou via SQL Editor.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Orgs + memberships
-- ---------------------------------------------------------------------------

create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.orgs enable row level security;

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);

create index if not exists memberships_user_id_idx on public.memberships(user_id);
create index if not exists memberships_org_id_idx on public.memberships(org_id);

alter table public.memberships enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers RLS
-- ---------------------------------------------------------------------------

create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = p_org_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_org_owner(p_org_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = p_org_id
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

drop policy if exists orgs_select_member on public.orgs;
drop policy if exists orgs_update_owner on public.orgs;
drop policy if exists orgs_delete_owner on public.orgs;
drop policy if exists memberships_select_org on public.memberships;

create policy orgs_select_member
on public.orgs
for select
to authenticated
using (public.is_org_member(id));

create policy orgs_update_owner
on public.orgs
for update
to authenticated
using (public.is_org_owner(id))
with check (public.is_org_owner(id));

create policy orgs_delete_owner
on public.orgs
for delete
to authenticated
using (public.is_org_owner(id));

create policy memberships_select_org
on public.memberships
for select
to authenticated
using (public.is_org_member(org_id));

-- Pas de policy insert/update/delete : géré via RPC (security definer) / back-office.

-- ---------------------------------------------------------------------------
-- Profiles (lié à auth.users)
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  default_org_id uuid null references public.orgs(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

create policy profiles_select_own
on public.profiles
for select
to authenticated
using (auth.uid() = id);

create policy profiles_insert_own
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Core game tables (multi-tenant via org_id)
-- ---------------------------------------------------------------------------

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  name text not null,
  kind text not null default 'fortune_wheel',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists games_org_id_idx on public.games(org_id);
alter table public.games enable row level security;

drop policy if exists games_select_member on public.games;
drop policy if exists games_insert_member on public.games;
drop policy if exists games_update_member on public.games;
drop policy if exists games_delete_member on public.games;

create policy games_select_member on public.games
for select to authenticated
using (public.is_org_member(org_id));

create policy games_insert_member on public.games
for insert to authenticated
with check (public.is_org_member(org_id));

create policy games_update_member on public.games
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy games_delete_member on public.games
for delete to authenticated
using (public.is_org_member(org_id));

create table if not exists public.configs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  version int not null default 1,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists configs_org_id_idx on public.configs(org_id);
create index if not exists configs_game_id_idx on public.configs(game_id);
alter table public.configs enable row level security;

drop policy if exists configs_select_member on public.configs;
drop policy if exists configs_insert_member on public.configs;
drop policy if exists configs_update_member on public.configs;
drop policy if exists configs_delete_member on public.configs;

create policy configs_select_member on public.configs
for select to authenticated
using (public.is_org_member(org_id));

create policy configs_insert_member on public.configs
for insert to authenticated
with check (public.is_org_member(org_id));

create policy configs_update_member on public.configs
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy configs_delete_member on public.configs
for delete to authenticated
using (public.is_org_member(org_id));

create table if not exists public.prizes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  label text not null,
  value text null,
  probability numeric null check (probability is null or (probability >= 0 and probability <= 1)),
  quantity int null check (quantity is null or quantity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists prizes_org_id_idx on public.prizes(org_id);
create index if not exists prizes_game_id_idx on public.prizes(game_id);
alter table public.prizes enable row level security;

drop policy if exists prizes_select_member on public.prizes;
drop policy if exists prizes_insert_member on public.prizes;
drop policy if exists prizes_update_member on public.prizes;
drop policy if exists prizes_delete_member on public.prizes;

create policy prizes_select_member on public.prizes
for select to authenticated
using (public.is_org_member(org_id));

create policy prizes_insert_member on public.prizes
for insert to authenticated
with check (public.is_org_member(org_id));

create policy prizes_update_member on public.prizes
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy prizes_delete_member on public.prizes
for delete to authenticated
using (public.is_org_member(org_id));

create table if not exists public.actions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  key text not null,
  label text not null,
  points int not null default 0,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (org_id, key)
);

create index if not exists actions_org_id_idx on public.actions(org_id);
alter table public.actions enable row level security;

drop policy if exists actions_select_member on public.actions;
drop policy if exists actions_insert_member on public.actions;
drop policy if exists actions_update_member on public.actions;
drop policy if exists actions_delete_member on public.actions;

create policy actions_select_member on public.actions
for select to authenticated
using (public.is_org_member(org_id));

create policy actions_insert_member on public.actions
for insert to authenticated
with check (public.is_org_member(org_id));

create policy actions_update_member on public.actions
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy actions_delete_member on public.actions
for delete to authenticated
using (public.is_org_member(org_id));

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  external_id text null,
  display_name text null,
  email text null,
  created_at timestamptz not null default now(),
  unique (org_id, external_id)
);

create index if not exists players_org_id_idx on public.players(org_id);
alter table public.players enable row level security;

drop policy if exists players_select_member on public.players;
drop policy if exists players_insert_member on public.players;
drop policy if exists players_update_member on public.players;
drop policy if exists players_delete_member on public.players;

create policy players_select_member on public.players
for select to authenticated
using (public.is_org_member(org_id));

create policy players_insert_member on public.players
for insert to authenticated
with check (public.is_org_member(org_id));

create policy players_update_member on public.players
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy players_delete_member on public.players
for delete to authenticated
using (public.is_org_member(org_id));

create table if not exists public.spins (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists spins_org_id_idx on public.spins(org_id);
create index if not exists spins_game_id_idx on public.spins(game_id);
create index if not exists spins_player_id_idx on public.spins(player_id);
alter table public.spins enable row level security;

drop policy if exists spins_select_member on public.spins;
drop policy if exists spins_insert_member on public.spins;
drop policy if exists spins_update_member on public.spins;
drop policy if exists spins_delete_member on public.spins;

create policy spins_select_member on public.spins
for select to authenticated
using (public.is_org_member(org_id));

create policy spins_insert_member on public.spins
for insert to authenticated
with check (public.is_org_member(org_id));

create policy spins_update_member on public.spins
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy spins_delete_member on public.spins
for delete to authenticated
using (public.is_org_member(org_id));

create table if not exists public.wins (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  spin_id uuid not null references public.spins(id) on delete cascade,
  prize_id uuid null references public.prizes(id) on delete set null,
  created_at timestamptz not null default now(),
  redeemed_at timestamptz null,
  status text not null default 'won' check (status in ('won', 'redeemed', 'canceled'))
);

create index if not exists wins_org_id_idx on public.wins(org_id);
create index if not exists wins_spin_id_idx on public.wins(spin_id);
create index if not exists wins_prize_id_idx on public.wins(prize_id);
alter table public.wins enable row level security;

drop policy if exists wins_select_member on public.wins;
drop policy if exists wins_insert_member on public.wins;
drop policy if exists wins_update_member on public.wins;
drop policy if exists wins_delete_member on public.wins;

create policy wins_select_member on public.wins
for select to authenticated
using (public.is_org_member(org_id));

create policy wins_insert_member on public.wins
for insert to authenticated
with check (public.is_org_member(org_id));

create policy wins_update_member on public.wins
for update to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy wins_delete_member on public.wins
for delete to authenticated
using (public.is_org_member(org_id));

-- ---------------------------------------------------------------------------
-- RPC: création d'org (1ère connexion)
-- ---------------------------------------------------------------------------

create or replace function public.create_org(p_name text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_org_id uuid;
  v_name text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  v_name := nullif(trim(p_name), '');
  if v_name is null then
    select coalesce(nullif(trim(split_part(u.email, '@', 1)), ''), 'Mon organisation')
      into v_name
    from auth.users u
    where u.id = v_user_id;
  end if;

  insert into public.orgs (name, created_by)
  values (v_name, v_user_id)
  returning id into v_org_id;

  insert into public.memberships (org_id, user_id, role)
  values (v_org_id, v_user_id, 'owner');

  update public.profiles
  set default_org_id = coalesce(default_org_id, v_org_id)
  where id = v_user_id;

  return v_org_id;
end;
$$;

revoke all on function public.create_org(text) from public;
grant execute on function public.create_org(text) to authenticated;

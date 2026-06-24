create or replace function public.is_super_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'paul@revyu.co'
$$;

create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
as $$
  select public.is_super_admin()
    or exists (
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
  select public.is_super_admin()
    or exists (
      select 1
      from public.memberships m
      where m.org_id = p_org_id
        and m.user_id = auth.uid()
        and m.role = 'owner'
    );
$$;

drop policy if exists profiles_select_super_admin on public.profiles;

create policy profiles_select_super_admin
on public.profiles
for select
to authenticated
using (public.is_super_admin());

create or replace function public.super_admin_dashboard_accounts()
returns table (
  account_id uuid,
  email text,
  full_name text,
  phone text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  phone_verified_at timestamptz,
  onboarding_completed_at timestamptz,
  org_id uuid,
  org_name text,
  org_created_at timestamptz,
  membership_role text,
  membership_created_at timestamptz,
  primary_game_id uuid,
  primary_game_name text,
  players_count bigint,
  spins_count bigint,
  account_kind text,
  lifecycle_stage text
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Access denied';
  end if;

  return query
  with first_membership as (
    select distinct on (m.user_id)
      m.user_id,
      m.org_id,
      m.role,
      m.created_at
    from public.memberships m
    order by m.user_id, m.created_at asc, m.org_id asc
  ),
  first_game as (
    select distinct on (g.org_id)
      g.org_id,
      g.id,
      g.name
    from public.games g
    order by g.org_id, g.created_at asc, g.id asc
  ),
  players_stats as (
    select
      p.org_id,
      count(*)::bigint as players_count
    from public.players p
    group by p.org_id
  ),
  spins_stats as (
    select
      s.org_id,
      count(*)::bigint as spins_count
    from public.spins s
    group by s.org_id
  )
  select
    au.id as account_id,
    au.email::text as email,
    coalesce(
      nullif(trim(au.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(au.raw_user_meta_data ->> 'name'), ''),
      nullif(trim(split_part(coalesce(au.email, ''), '@', 1)), '')
    )::text as full_name,
    nullif(trim(p.phone), '')::text as phone,
    p.role::text as role,
    au.created_at,
    au.last_sign_in_at,
    p.phone_verified_at,
    p.onboarding_completed_at,
    fm.org_id,
    o.name::text as org_name,
    o.created_at as org_created_at,
    fm.role::text as membership_role,
    fm.created_at as membership_created_at,
    fg.id as primary_game_id,
    fg.name::text as primary_game_name,
    coalesce(ps.players_count, 0)::bigint as players_count,
    coalesce(ss.spins_count, 0)::bigint as spins_count,
    (
      case
        when fm.org_id is not null then 'saas_user'
        else 'prospect'
      end
    )::text as account_kind,
    (
      case
        when p.onboarding_completed_at is not null then 'active'
        when p.phone_verified_at is not null or fm.org_id is not null then 'onboarding'
        when p.created_at is not null then 'workspace_ready'
        else 'prospect'
      end
    )::text as lifecycle_stage
  from auth.users au
  left join public.profiles p
    on p.id = au.id
  left join first_membership fm
    on fm.user_id = au.id
  left join public.orgs o
    on o.id = fm.org_id
  left join first_game fg
    on fg.org_id = fm.org_id
  left join players_stats ps
    on ps.org_id = fm.org_id
  left join spins_stats ss
    on ss.org_id = fm.org_id
  where au.email is not null
  order by
    case
      when p.onboarding_completed_at is not null then 0
      when fm.org_id is not null then 1
      else 2
    end asc,
    au.created_at desc;
end;
$$;

revoke all on function public.super_admin_dashboard_accounts() from public;
grant execute on function public.super_admin_dashboard_accounts() to authenticated;

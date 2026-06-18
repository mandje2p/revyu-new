create or replace function public.ensure_default_game(
  p_org_id uuid,
  p_name text default 'Mon jeu'
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_game_id uuid;
  v_name text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_org_id is null then
    raise exception 'p_org_id is required';
  end if;

  if not exists (
    select 1
    from public.memberships m
    where m.org_id = p_org_id
      and m.user_id = v_user_id
  ) then
    raise exception 'Forbidden'
      using errcode = '42501';
  end if;

  perform 1
  from public.orgs o
  where o.id = p_org_id
  for update;

  if not found then
    raise exception 'Organization not found';
  end if;

  select g.id
    into v_game_id
  from public.games g
  where g.org_id = p_org_id
  order by g.created_at asc
  limit 1;

  if v_game_id is not null then
    return v_game_id;
  end if;

  v_name := coalesce(nullif(trim(p_name), ''), 'Mon jeu');

  insert into public.games (org_id, name)
  values (p_org_id, v_name)
  returning id into v_game_id;

  return v_game_id;
end;
$$;

revoke all on function public.ensure_default_game(uuid, text) from public;
grant execute on function public.ensure_default_game(uuid, text) to authenticated;

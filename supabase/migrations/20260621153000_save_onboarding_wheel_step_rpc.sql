create or replace function public.save_onboarding_wheel_step(
  p_game_id uuid,
  p_name text,
  p_prizes jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_org_id uuid;
  v_phone_verified_at timestamptz;
  v_onboarding_completed_at timestamptz;
  v_prize jsonb;
  v_label text;
  v_probability numeric;
  v_quantity integer;
  v_stock_unlimited boolean;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select g.org_id
    into v_org_id
  from public.games g
  where g.id = p_game_id
  limit 1;

  if v_org_id is null then
    raise exception 'Game not found';
  end if;

  select p.phone_verified_at, p.onboarding_completed_at
    into v_phone_verified_at, v_onboarding_completed_at
  from public.profiles p
  where p.id = v_user_id
  limit 1;

  if not exists (
    select 1
    from public.memberships m
    where m.org_id = v_org_id
      and m.user_id = v_user_id
  ) then
    raise exception 'Onboarding wheel update forbidden';
  end if;

  if v_phone_verified_at is null then
    raise exception 'Phone verification required';
  end if;

  if v_onboarding_completed_at is not null then
    raise exception 'Onboarding already completed';
  end if;

  update public.games
  set
    name = coalesce(nullif(trim(p_name), ''), name),
    is_active = true
  where id = p_game_id
    and org_id = v_org_id;

  delete from public.prizes
  where game_id = p_game_id
    and org_id = v_org_id;

  if jsonb_typeof(coalesce(p_prizes, '[]'::jsonb)) <> 'array' then
    raise exception 'Invalid prizes payload';
  end if;

  for v_prize in
    select value
    from jsonb_array_elements(coalesce(p_prizes, '[]'::jsonb))
  loop
    v_label := nullif(trim(coalesce(v_prize ->> 'name', '')), '');
    if v_label is null then
      continue;
    end if;

    v_stock_unlimited := coalesce((v_prize ->> 'stockUnlimited')::boolean, false);

    if coalesce(v_prize ->> 'probability', '') ~ '^-?[0-9]+(\.[0-9]+)?$' then
      v_probability := greatest(0::numeric, least(1::numeric, ((v_prize ->> 'probability')::numeric) / 100));
    else
      v_probability := 0;
    end if;

    if v_stock_unlimited then
      v_quantity := null;
    elsif coalesce(v_prize ->> 'stockInitial', '') ~ '^[0-9]+$' then
      v_quantity := greatest(0, (v_prize ->> 'stockInitial')::integer);
    else
      v_quantity := 0;
    end if;

    insert into public.prizes (org_id, game_id, label, value, probability, quantity, is_active)
    values (v_org_id, p_game_id, v_label, v_label, v_probability, v_quantity, true);
  end loop;
end;
$$;

grant execute on function public.save_onboarding_wheel_step(uuid, text, jsonb) to authenticated;

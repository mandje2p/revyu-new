create unique index if not exists spins_game_player_uidx
on public.spins(game_id, player_id);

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

  if not public.is_org_admin(p_org_id) then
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

  if not public.is_org_admin(v_org_id) then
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

revoke all on function public.save_onboarding_wheel_step(uuid, text, jsonb) from public;
grant execute on function public.save_onboarding_wheel_step(uuid, text, jsonb) to authenticated;

create or replace function public.log_public_spin(
  p_game_id uuid,
  p_external_id text,
  p_email text default null,
  p_full_name text default null,
  p_phone text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_request_spin boolean default false,
  p_spin_metadata jsonb default '{}'::jsonb
)
returns table (
  game_id uuid,
  org_id uuid,
  player_id uuid,
  spin_id uuid,
  win_id uuid,
  is_win boolean,
  prize_id uuid,
  prize_label text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_external_id text := nullif(trim(coalesce(p_external_id, '')), '');
  v_email text := nullif(trim(coalesce(p_email, '')), '');
  v_full_name text := nullif(trim(coalesce(p_full_name, '')), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_metadata jsonb := case
    when jsonb_typeof(coalesce(p_metadata, '{}'::jsonb)) = 'object' then coalesce(p_metadata, '{}'::jsonb)
    else '{}'::jsonb
  end;
  v_spin_metadata jsonb := case
    when jsonb_typeof(coalesce(p_spin_metadata, '{}'::jsonb)) = 'object' then coalesce(p_spin_metadata, '{}'::jsonb)
    else '{}'::jsonb
  end;
  v_existing_spin_id uuid;
  v_existing_win_id uuid;
  v_existing_prize_id uuid;
  v_existing_prize_label text;
  v_inserted_spin_id uuid;
  v_selected_prize_id uuid;
  v_selected_prize_label text;
  v_loss_probability numeric := 0;
  v_attempt integer;
  v_should_try_win boolean;
begin
  if p_game_id is null then
    raise exception 'gameId is required';
  end if;

  if v_external_id is null then
    raise exception 'externalId is required';
  end if;

  select *
    into v_game
  from public.games
  where id = p_game_id
    and is_active = true
  limit 1;

  if v_game.id is null then
    raise exception 'Game not found'
      using errcode = 'P0002';
  end if;

  begin
    insert into public.players (org_id, external_id, email, full_name, display_name, phone)
    values (v_game.org_id, v_external_id, v_email, v_full_name, v_full_name, v_phone)
    on conflict (org_id, external_id) do update
    set
      email = coalesce(excluded.email, public.players.email),
      full_name = coalesce(excluded.full_name, public.players.full_name),
      display_name = coalesce(excluded.display_name, public.players.display_name),
      phone = coalesce(excluded.phone, public.players.phone)
    returning players.id into player_id;
  exception
    when unique_violation then
      if v_email is null then
        raise;
      end if;

      select p.id
        into player_id
      from public.players p
      where p.org_id = v_game.org_id
        and p.email = v_email
      order by p.created_at asc
      limit 1;

      if player_id is null then
        raise exception 'Cet email a déjà été utilisé.'
          using errcode = '23505';
      end if;

      if exists (
        select 1
        from public.wins w
        join public.spins s on s.id = w.spin_id
        where s.game_id = p_game_id
          and s.player_id = player_id
          and w.status <> 'canceled'
      ) then
        raise exception 'Déjà joué et gagné avec cet email.'
          using errcode = '23505';
      end if;

      raise exception 'Cet email a déjà été utilisé.'
        using errcode = '23505';
  end;

  select s.id, w.id, w.prize_id, p.label
    into v_existing_spin_id, v_existing_win_id, v_existing_prize_id, v_existing_prize_label
  from public.spins s
  left join public.wins w
    on w.spin_id = s.id
   and w.status <> 'canceled'
  left join public.prizes p
    on p.id = w.prize_id
  where s.game_id = p_game_id
    and s.player_id = player_id
  order by s.created_at desc
  limit 1;

  if not p_request_spin then
    return query
    select p_game_id, v_game.org_id, player_id, v_existing_spin_id, v_existing_win_id, v_existing_win_id is not null, v_existing_prize_id, v_existing_prize_label;
    return;
  end if;

  insert into public.spins (org_id, game_id, player_id, metadata)
  values (
    v_game.org_id,
    p_game_id,
    player_id,
    v_metadata || jsonb_build_object('selection_source', 'server', 'win', false, 'prize_label', null)
  )
  on conflict (game_id, player_id) do nothing
  returning id into v_inserted_spin_id;

  if v_inserted_spin_id is null then
    select s.id, w.id, w.prize_id, p.label
      into v_existing_spin_id, v_existing_win_id, v_existing_prize_id, v_existing_prize_label
    from public.spins s
    left join public.wins w
      on w.spin_id = s.id
     and w.status <> 'canceled'
    left join public.prizes p
      on p.id = w.prize_id
    where s.game_id = p_game_id
      and s.player_id = player_id
    order by s.created_at desc
    limit 1;

    return query
    select p_game_id, v_game.org_id, player_id, v_existing_spin_id, v_existing_win_id, v_existing_win_id is not null, v_existing_prize_id, v_existing_prize_label;
    return;
  end if;

  select coalesce(
    greatest(
      0::numeric,
      least(
        100::numeric,
        case
          when jsonb_typeof(c.data) = 'object'
            and jsonb_typeof(c.data -> 'wheel') = 'object'
            and coalesce(c.data -> 'wheel' ->> 'lossProbabilityPct', '') ~ '^-?[0-9]+(\.[0-9]+)?$'
          then (c.data -> 'wheel' ->> 'lossProbabilityPct')::numeric
          else 0::numeric
        end
      )
    ),
    0::numeric
  )
    into v_loss_probability
  from public.configs c
  where c.game_id = p_game_id
    and c.key is null
  order by c.version desc, c.created_at desc
  limit 1;

  for v_attempt in 1..32 loop
    v_selected_prize_id := null;
    v_selected_prize_label := null;

    select exists (
      select 1
      from public.prizes p
      where p.game_id = p_game_id
        and p.is_active = true
        and (p.quantity is null or p.quantity > 0)
    )
      into v_should_try_win;

    exit when not v_should_try_win;
    exit when random() < (v_loss_probability / 100.0);

    with available as (
      select
        p.id,
        p.label,
        p.created_at,
        case
          when coalesce(sum(coalesce(p.probability, 0)) over (), 0) > 0
            then coalesce(p.probability, 0) / sum(coalesce(p.probability, 0)) over ()
          else 1::numeric / count(*) over ()
        end as weight
      from public.prizes p
      where p.game_id = p_game_id
        and p.is_active = true
        and (p.quantity is null or p.quantity > 0)
    ),
    weighted as (
      select
        a.id,
        a.label,
        sum(a.weight) over (order by a.created_at asc, a.id asc rows between unbounded preceding and current row) as cumulative
      from available a
    ),
    draw as (
      select random() as value
    )
    select w.id, w.label
      into v_selected_prize_id, v_selected_prize_label
    from weighted w
    cross join draw d
    where w.cumulative >= d.value
    order by w.cumulative asc
    limit 1;

    exit when v_selected_prize_id is null;

    update public.prizes
    set quantity = case when quantity is null then null else quantity - 1 end
    where id = v_selected_prize_id
      and game_id = p_game_id
      and is_active = true
      and (quantity is null or quantity > 0)
    returning prizes.id, prizes.label
      into v_selected_prize_id, v_selected_prize_label;

    exit when found;
  end loop;

  is_win := v_selected_prize_id is not null;
  prize_id := v_selected_prize_id;
  prize_label := case when is_win then v_selected_prize_label else null end;
  spin_id := v_inserted_spin_id;
  org_id := v_game.org_id;
  game_id := p_game_id;

  update public.spins
  set metadata = coalesce(metadata, '{}'::jsonb)
    || v_metadata
    || v_spin_metadata
    || jsonb_build_object(
      'selection_source', 'server',
      'win', is_win,
      'prize_label', prize_label,
      'stock_guarded', true
    )
  where id = v_inserted_spin_id;

  if is_win then
    insert into public.wins (org_id, spin_id, prize_id)
    values (v_game.org_id, v_inserted_spin_id, prize_id)
    returning wins.id into win_id;
  else
    win_id := null;
  end if;

  return next;
end;
$$;

revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from public;

create or replace function public.redeem_win_token(
  p_token text,
  p_member_user_id uuid
)
returns table (
  org_id uuid,
  win_id uuid,
  redeemed_at timestamptz,
  already_redeemed boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token text := nullif(trim(coalesce(p_token, '')), '');
  v_redemption public.win_redemptions%rowtype;
  v_win public.wins%rowtype;
  v_now timestamptz;
begin
  if v_token is null then
    raise exception 'token is required';
  end if;

  if p_member_user_id is null then
    raise exception 'Member authentication required to redeem this token'
      using errcode = '42501';
  end if;

  select *
    into v_redemption
  from public.win_redemptions
  where token = v_token
  limit 1
  for update;

  if v_redemption.id is null then
    raise exception 'Redemption not found'
      using errcode = 'P0002';
  end if;

  if not exists (
    select 1
    from public.memberships m
    where m.org_id = v_redemption.org_id
      and m.user_id = p_member_user_id
  ) then
    raise exception 'Member authentication required to redeem this token'
      using errcode = '42501';
  end if;

  select *
    into v_win
  from public.wins
  where id = v_redemption.win_id
  limit 1
  for update;

  if v_win.id is null then
    raise exception 'Win not found'
      using errcode = 'P0002';
  end if;

  if v_redemption.redeemed_at is not null or v_win.redeemed_at is not null or v_win.status = 'redeemed' then
    return query
    select v_redemption.org_id, v_redemption.win_id, coalesce(v_redemption.redeemed_at, v_win.redeemed_at), true;
    return;
  end if;

  if v_win.status = 'canceled' then
    raise exception 'Win already redeemed'
      using errcode = '23514';
  end if;

  v_now := now();

  update public.win_redemptions
  set redeemed_at = v_now
  where id = v_redemption.id;

  update public.wins
  set redeemed_at = v_now,
      status = 'redeemed'
  where id = v_win.id;

  return query
  select v_redemption.org_id, v_redemption.win_id, v_now, false;
end;
$$;

revoke all on function public.redeem_win_token(text, uuid) from public;

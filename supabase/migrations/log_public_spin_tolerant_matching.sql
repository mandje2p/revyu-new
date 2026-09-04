-- Migration: rendre le matching client_proposed tolérant aux emojis et fournir un fallback
-- si le label ne matche aucun prix en base.
--
-- Le frontend envoie le label complet (ex: "DESSERT 🧁" ou "-10% 🚀") alors que la
-- base stocke souvent le label sans l'emoji ("Dessert", "-10%"). On strip donc tous
-- les caractères non alphanumériques des deux côtés avant le like, et on retombe sur
-- le premier prix actif du jeu si aucun match n'est trouvé.

create or replace function public.log_public_spin(
  p_game_id uuid,
  p_external_id text,
  p_email text default null,
  p_full_name text default null,
  p_phone text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_request_spin boolean default false,
  p_spin_metadata jsonb default '{}'::jsonb,
  p_prize_label text default null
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
#variable_conflict use_column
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
  v_requested_prize_label text := lower(nullif(trim(coalesce(p_prize_label, '')), ''));
  v_requested_prize_normalized text;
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
  v_selection_source text := 'server_random';
begin
  -- Normalise le label client : strip emojis, ponctuation, espaces multiples
  -- pour tolérer "DESSERT 🧁" envoyé par le front vs "Dessert" en base.
  v_requested_prize_normalized := nullif(
    regexp_replace(
      regexp_replace(coalesce(v_requested_prize_label, ''), '[^[:alnum:]à-ÿ]+', '', 'g'),
      '\s+',
      '',
      'g'
    ),
    ''
  );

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

  -- Nettoyage d'un spin orphelin (sans win) pour permettre un nouveau spin gagnant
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

  if v_existing_spin_id is not null and v_existing_win_id is null then
    delete from public.spins where id = v_existing_spin_id;
    v_existing_spin_id := null;
  end if;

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
    v_metadata || jsonb_build_object('selection_source', 'pending', 'win', false, 'prize_label', null)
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

  if v_requested_prize_label is not null then
    v_selection_source := 'client_proposed';

    -- 1) Tentative de matching direct (tolérant emojis/espaces) sur le label
    select p.id, p.label
      into v_selected_prize_id, v_selected_prize_label
    from public.prizes p
    where p.game_id = p_game_id
      and p.is_active = true
      and (p.quantity is null or p.quantity > 0)
      and regexp_replace(lower(p.label), '[^[:alnum:]à-ÿ]+', '', 'g') like '%' || v_requested_prize_normalized || '%'
    order by p.created_at asc
    limit 1
    for update;

    -- 2) Fallback si pas de match : on prend le premier prix actif (par prix puis id)
    --    pour garantir la création d'un win et l'envoi de l'email.
    if v_selected_prize_id is null then
      select p.id, p.label
        into v_selected_prize_id, v_selected_prize_label
      from public.prizes p
      where p.game_id = p_game_id
        and p.is_active = true
        and (p.quantity is null or p.quantity > 0)
      order by p.created_at asc, p.id asc
      limit 1
      for update;
    end if;

    if v_selected_prize_id is not null then
      update public.prizes
      set quantity = case when quantity is null then null else quantity - 1 end
      where id = v_selected_prize_id
        and game_id = p_game_id
        and is_active = true
        and (quantity is null or quantity > 0);

      if not found then
        v_selected_prize_id := null;
        v_selected_prize_label := null;
      end if;
    end if;
  else
    v_selection_source := 'server_random';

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
  end if;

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
      'selection_source', v_selection_source,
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

revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb, text) from public;
grant execute on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb, text) to service_role;
grant execute on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb, text) to anon;

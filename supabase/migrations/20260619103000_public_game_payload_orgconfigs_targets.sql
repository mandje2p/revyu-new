-- Complète le payload public du jeu avec :
-- - la vraie config jeu (configs.key IS NULL),
-- - les orgConfigs du tenant,
-- - les targets d'actions résolues pour la roue et le footer public.
create or replace function public.get_public_game_payload(p_game_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_config jsonb := '{}'::jsonb;
  v_display jsonb := '{}'::jsonb;
  v_latest_config public.configs%rowtype;
  v_latest_org_config public.configs%rowtype;
  v_org_configs jsonb := '{}'::jsonb;
  v_targets jsonb := '{}'::jsonb;
  v_prizes jsonb := '[]'::jsonb;
  v_actions jsonb := '[]'::jsonb;
  v_place_id text;
  v_google_target text;
begin
  select *
    into v_game
  from public.games
  where id = p_game_id
    and is_active = true
  limit 1;

  if v_game.id is null then
    return null;
  end if;

  select *
    into v_latest_config
  from public.configs
  where game_id = p_game_id
    and key is null
  order by version desc, created_at desc
  limit 1;

  if v_latest_config.id is not null and jsonb_typeof(v_latest_config.data) = 'object' then
    v_config := v_latest_config.data;
  end if;

  select *
    into v_latest_org_config
  from public.configs
  where org_id = v_game.org_id
    and key = 'orgConfigs'
  order by version desc, created_at desc
  limit 1;

  if v_latest_org_config.id is not null and jsonb_typeof(v_latest_org_config.data) = 'object' then
    v_org_configs := v_latest_org_config.data;
  end if;

  v_place_id := nullif(btrim(coalesce(v_org_configs ->> 'placeId', '')), '');
  v_google_target := coalesce(
    nullif(btrim(coalesce(v_org_configs ->> 'reviewUrl', '')), ''),
    case
      when v_place_id is not null then 'https://search.google.com/local/writereview?placeid=' || replace(v_place_id, ' ', '%20')
      else null
    end
  );

  v_targets := jsonb_strip_nulls(
    jsonb_build_object(
      'google', v_google_target,
      'instagram', nullif(btrim(coalesce(v_org_configs ->> 'instagramUrl', '')), ''),
      'tiktok', nullif(btrim(coalesce(v_org_configs ->> 'tiktokUrl', '')), ''),
      'facebook', nullif(btrim(coalesce(v_org_configs ->> 'facebookUrl', '')), ''),
      'tripadvisor', nullif(btrim(coalesce(v_org_configs ->> 'tripadvisorUrl', '')), '')
    )
  );

  v_display := coalesce(v_config -> 'display', '{}'::jsonb)
    || jsonb_strip_nulls(
      jsonb_build_object(
        'businessName',
        coalesce(
          nullif(btrim(coalesce(v_config -> 'display' ->> 'businessName', '')), ''),
          nullif(btrim(coalesce(v_config -> 'display' ->> 'companyName', '')), ''),
          nullif(btrim(coalesce(v_org_configs ->> 'name', '')), '')
        ),
        'companyName',
        coalesce(
          nullif(btrim(coalesce(v_config -> 'display' ->> 'companyName', '')), ''),
          nullif(btrim(coalesce(v_config -> 'display' ->> 'businessName', '')), ''),
          nullif(btrim(coalesce(v_org_configs ->> 'name', '')), '')
        ),
        'businessAddress',
        coalesce(
          nullif(btrim(coalesce(v_config -> 'display' ->> 'businessAddress', '')), ''),
          nullif(btrim(coalesce(v_config -> 'display' ->> 'address', '')), ''),
          nullif(btrim(coalesce(v_org_configs ->> 'address', '')), '')
        ),
        'address',
        coalesce(
          nullif(btrim(coalesce(v_config -> 'display' ->> 'address', '')), ''),
          nullif(btrim(coalesce(v_config -> 'display' ->> 'businessAddress', '')), ''),
          nullif(btrim(coalesce(v_org_configs ->> 'address', '')), '')
        )
      )
    );

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'name', p.label,
        'value', p.value,
        'probability', case when p.probability is null then null else round((p.probability * 100)::numeric, 2) end,
        'stockUnlimited', p.quantity is null,
        'stockInitial', case when p.quantity is null then '-' else p.quantity::text end
      )
      order by p.created_at asc
    ),
    '[]'::jsonb
  )
    into v_prizes
  from public.prizes p
  where p.game_id = p_game_id
    and p.is_active = true;

  if jsonb_typeof(v_config -> 'actions') = 'array' then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', coalesce(nullif(btrim(coalesce(configured.cfg_action ->> 'id', '')), ''), gen_random_uuid()::text),
          'source', configured.source,
          'target', coalesce(nullif(btrim(coalesce(configured.cfg_action ->> 'target', '')), ''), v_targets ->> configured.source, '')
        )
        order by configured.ord
      ),
      '[]'::jsonb
    )
      into v_actions
    from (
      select cfg_action, cfg_action ->> 'source' as source, ord
      from jsonb_array_elements(v_config -> 'actions') with ordinality as configured(cfg_action, ord)
    ) configured
    where configured.source in ('google', 'instagram', 'tiktok', 'facebook', 'tripadvisor');
  else
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'source', a.key,
          'target', coalesce(v_targets ->> a.key, '')
        )
        order by a.created_at asc
      ),
      '[]'::jsonb
    )
      into v_actions
    from public.actions a
    where a.org_id = v_game.org_id
      and a.enabled = true
      and a.key in ('google', 'instagram', 'tiktok', 'facebook', 'tripadvisor');
  end if;

  return jsonb_build_object(
    'gameId', v_game.id,
    'name', v_game.name,
    'theme', coalesce(v_config -> 'theme', '{}'::jsonb),
    'branding', coalesce(v_config -> 'branding', '{}'::jsonb),
    'display', v_display,
    'wheel', coalesce(v_config -> 'wheel', '{}'::jsonb),
    'prizes', v_prizes,
    'actions', v_actions,
    'orgConfigs', v_org_configs,
    'targets', v_targets
  );
end;
$$;

revoke all on function public.get_public_game_payload(uuid) from public;
grant execute on function public.get_public_game_payload(uuid) to anon, authenticated;

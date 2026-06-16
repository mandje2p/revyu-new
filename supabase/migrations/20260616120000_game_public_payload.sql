-- Index de lecture des dernières configs par jeu
create index if not exists configs_game_version_created_idx
on public.configs (game_id, version desc, created_at desc);

-- Payload public minimal pour /play (branding + gains + actions) sans exposer l'admin.
create or replace function public.get_public_game_payload(p_game_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game public.games%rowtype;
  v_config jsonb := '{}'::jsonb;
  v_latest_config public.configs%rowtype;
  v_prizes jsonb := '[]'::jsonb;
  v_actions jsonb := '[]'::jsonb;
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
  order by version desc, created_at desc
  limit 1;

  if v_latest_config.id is not null and jsonb_typeof(v_latest_config.data) = 'object' then
    v_config := v_latest_config.data;
  end if;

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

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', a.id,
        'source', a.key,
        'target', ''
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

  if jsonb_typeof(v_config -> 'actions') = 'array' then
    v_actions := (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', coalesce(cfg_action ->> 'id', gen_random_uuid()::text),
            'source', cfg_action ->> 'source',
            'target', coalesce(cfg_action ->> 'target', '')
          )
        ),
        '[]'::jsonb
      )
      from jsonb_array_elements(v_config -> 'actions') as cfg_action
      where cfg_action ->> 'source' in ('google', 'instagram', 'tiktok', 'facebook', 'tripadvisor')
    );
  end if;

  return jsonb_build_object(
    'gameId', v_game.id,
    'name', v_game.name,
    'theme', coalesce(v_config -> 'theme', '{}'::jsonb),
    'branding', coalesce(v_config -> 'branding', '{}'::jsonb),
    'display', coalesce(v_config -> 'display', '{}'::jsonb),
    'wheel', coalesce(v_config -> 'wheel', '{}'::jsonb),
    'prizes', v_prizes,
    'actions', v_actions
  );
end;
$$;

revoke all on function public.get_public_game_payload(uuid) from public;
grant execute on function public.get_public_game_payload(uuid) to anon, authenticated;

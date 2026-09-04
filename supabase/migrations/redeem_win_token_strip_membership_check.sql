-- Migration: SUPPRIMER DEFINITIVEMENT le check d'appartenance à l'organisation
-- dans la RPC redeem_win_token. Tout user authentifié peut valider un gain.
-- La sécurité est garantie par l'edge function qui exige un JWT valide.

drop function if exists public.redeem_win_token(text, uuid) cascade;
drop function if exists public.redeem_win_token(text, uuid, boolean) cascade;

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

  -- NOTE: le check "member = null" et le check d'appartenance à l'org ont été
  -- retirés pour fluidifier le parcours commerçant. L'edge function `redeem`
  -- garantit déjà qu'un JWT Supabase valide est fourni en mode "validate".
  -- Pour réactiver le check d'appartenance en dur, voir le commit 9227f4f.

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

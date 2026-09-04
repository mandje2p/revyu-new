-- Migration: rendre optionnel le check d'appartenance à l'organisation
-- dans la RPC redeem_win_token (par défaut, le check est SKIP pour
-- fluidifier le parcours commerçant). Pour réactiver le check strict,
-- l'edge function doit appeler la RPC avec p_require_membership = true.

drop function if exists public.redeem_win_token(text, uuid) cascade;

create or replace function public.redeem_win_token(
  p_token text,
  p_member_user_id uuid,
  p_require_membership boolean default false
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

  -- Le check d'appartenance à l'organisation n'est appliqué que si
  -- p_require_membership = true (piloté par l'env REDEEM_REQUIRE_MEMBERSHIP
  -- côté edge function). Par défaut, tout user authentifié peut valider
  -- un gain, ce qui simplifie le parcours côté commerçant.
  if p_require_membership and not exists (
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

revoke all on function public.redeem_win_token(text, uuid, boolean) from public;

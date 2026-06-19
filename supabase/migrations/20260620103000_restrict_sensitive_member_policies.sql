create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.org_id = p_org_id
      and m.user_id = auth.uid()
      and m.role in ('owner', 'admin')
  );
$$;

drop policy if exists games_insert_member on public.games;
drop policy if exists games_update_member on public.games;
drop policy if exists games_delete_member on public.games;

create policy games_insert_admin on public.games
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy games_update_admin on public.games
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy games_delete_admin on public.games
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists configs_select_member on public.configs;
drop policy if exists configs_insert_member on public.configs;
drop policy if exists configs_update_member on public.configs;
drop policy if exists configs_delete_member on public.configs;

create policy configs_select_admin on public.configs
for select to authenticated
using (public.is_org_admin(org_id));

create policy configs_insert_admin on public.configs
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy configs_update_admin on public.configs
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy configs_delete_admin on public.configs
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists prizes_insert_member on public.prizes;
drop policy if exists prizes_update_member on public.prizes;
drop policy if exists prizes_delete_member on public.prizes;

create policy prizes_insert_admin on public.prizes
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy prizes_update_admin on public.prizes
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy prizes_delete_admin on public.prizes
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists actions_insert_member on public.actions;
drop policy if exists actions_update_member on public.actions;
drop policy if exists actions_delete_member on public.actions;

create policy actions_insert_admin on public.actions
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy actions_update_admin on public.actions
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy actions_delete_admin on public.actions
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists players_select_member on public.players;
drop policy if exists players_insert_member on public.players;
drop policy if exists players_update_member on public.players;
drop policy if exists players_delete_member on public.players;

create policy players_select_admin on public.players
for select to authenticated
using (public.is_org_admin(org_id));

create policy players_insert_admin on public.players
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy players_update_admin on public.players
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy players_delete_admin on public.players
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists spins_select_member on public.spins;
drop policy if exists spins_insert_member on public.spins;
drop policy if exists spins_update_member on public.spins;
drop policy if exists spins_delete_member on public.spins;

create policy spins_select_admin on public.spins
for select to authenticated
using (public.is_org_admin(org_id));

create policy spins_insert_admin on public.spins
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy spins_update_admin on public.spins
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy spins_delete_admin on public.spins
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists wins_select_member on public.wins;
drop policy if exists wins_insert_member on public.wins;
drop policy if exists wins_update_member on public.wins;
drop policy if exists wins_delete_member on public.wins;

create policy wins_select_admin on public.wins
for select to authenticated
using (public.is_org_admin(org_id));

create policy wins_insert_admin on public.wins
for insert to authenticated
with check (public.is_org_admin(org_id));

create policy wins_update_admin on public.wins
for update to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy wins_delete_admin on public.wins
for delete to authenticated
using (public.is_org_admin(org_id));

drop policy if exists win_redemptions_select_member on public.win_redemptions;
drop policy if exists win_redemptions_insert_member on public.win_redemptions;
drop policy if exists win_redemptions_update_member on public.win_redemptions;
drop policy if exists win_redemptions_delete_member on public.win_redemptions;

create policy win_redemptions_select_admin
on public.win_redemptions
for select
to authenticated
using (public.is_org_admin(org_id));

create policy win_redemptions_insert_admin
on public.win_redemptions
for insert
to authenticated
with check (public.is_org_admin(org_id));

create policy win_redemptions_update_admin
on public.win_redemptions
for update
to authenticated
using (public.is_org_admin(org_id))
with check (public.is_org_admin(org_id));

create policy win_redemptions_delete_admin
on public.win_redemptions
for delete
to authenticated
using (public.is_org_admin(org_id));

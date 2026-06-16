create table if not exists public.win_redemptions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  win_id uuid not null references public.wins(id) on delete cascade,
  token text not null,
  issued_to_email text null,
  issued_to_full_name text null,
  issued_to_phone text null,
  issued_at timestamptz not null default now(),
  redeemed_at timestamptz null
);

create index if not exists win_redemptions_org_id_idx on public.win_redemptions(org_id);
create index if not exists win_redemptions_win_id_idx on public.win_redemptions(win_id);
create unique index if not exists win_redemptions_token_uidx on public.win_redemptions(token);
create unique index if not exists win_redemptions_win_active_uidx on public.win_redemptions(win_id) where redeemed_at is null;

alter table public.win_redemptions enable row level security;

drop policy if exists win_redemptions_select_member on public.win_redemptions;
drop policy if exists win_redemptions_insert_member on public.win_redemptions;
drop policy if exists win_redemptions_update_member on public.win_redemptions;
drop policy if exists win_redemptions_delete_member on public.win_redemptions;

create policy win_redemptions_select_member
on public.win_redemptions
for select
to authenticated
using (public.is_org_member(org_id));

create policy win_redemptions_insert_member
on public.win_redemptions
for insert
to authenticated
with check (public.is_org_member(org_id));

create policy win_redemptions_update_member
on public.win_redemptions
for update
to authenticated
using (public.is_org_member(org_id))
with check (public.is_org_member(org_id));

create policy win_redemptions_delete_member
on public.win_redemptions
for delete
to authenticated
using (public.is_org_member(org_id));

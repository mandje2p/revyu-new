alter table public.profiles
  add column if not exists phone text null,
  add column if not exists phone_verified_at timestamptz null;

create table if not exists public.phone_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  phone text not null,
  code_hash text not null,
  attempts int not null default 0 check (attempts >= 0),
  max_attempts int not null default 5 check (max_attempts between 1 and 10),
  provider_name text not null default 'smspartner',
  provider_message_id text null,
  expires_at timestamptz not null,
  verified_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists phone_otps_user_id_created_at_idx
  on public.phone_otps(user_id, created_at desc);

alter table public.phone_otps enable row level security;

drop policy if exists phone_otps_select_own on public.phone_otps;
drop policy if exists phone_otps_insert_own on public.phone_otps;
drop policy if exists phone_otps_update_own on public.phone_otps;
drop policy if exists phone_otps_delete_own on public.phone_otps;

create policy phone_otps_select_own
on public.phone_otps
for select
to authenticated
using (auth.uid() = user_id);

create policy phone_otps_insert_own
on public.phone_otps
for insert
to authenticated
with check (auth.uid() = user_id);

create policy phone_otps_update_own
on public.phone_otps
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy phone_otps_delete_own
on public.phone_otps
for delete
to authenticated
using (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, phone, phone_verified_at)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    null
  )
  on conflict (id) do update
  set phone = coalesce(excluded.phone, public.profiles.phone);

  return new;
end;
$$;

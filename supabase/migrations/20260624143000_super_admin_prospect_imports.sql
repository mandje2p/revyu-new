create table if not exists public.prospect_imports (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  full_name text null,
  phone text null,
  company text null,
  notes text null,
  merged_user_id uuid null references auth.users(id) on delete set null,
  imported_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint prospect_imports_email_unique unique (email)
);

alter table public.prospect_imports enable row level security;

drop policy if exists prospect_imports_select_super_admin on public.prospect_imports;
create policy prospect_imports_select_super_admin
on public.prospect_imports
for select
to authenticated
using (public.is_super_admin());

drop policy if exists prospect_imports_insert_super_admin on public.prospect_imports;
create policy prospect_imports_insert_super_admin
on public.prospect_imports
for insert
to authenticated
with check (public.is_super_admin());

drop policy if exists prospect_imports_update_super_admin on public.prospect_imports;
create policy prospect_imports_update_super_admin
on public.prospect_imports
for update
to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists prospect_imports_delete_super_admin on public.prospect_imports;
create policy prospect_imports_delete_super_admin
on public.prospect_imports
for delete
to authenticated
using (public.is_super_admin());

create or replace function public.set_prospect_imports_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_prospect_imports_updated_at on public.prospect_imports;
create trigger set_prospect_imports_updated_at
before update on public.prospect_imports
for each row
execute function public.set_prospect_imports_updated_at();

create or replace function public.upsert_prospect_imports(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  affected_rows integer := 0;
begin
  if not public.is_super_admin() then
    raise exception 'Access denied';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Invalid payload';
  end if;

  insert into public.prospect_imports (
    email,
    full_name,
    phone,
    company,
    notes,
    merged_user_id,
    imported_by
  )
  select distinct on (lower(trim(input.email)))
    lower(trim(input.email)) as email,
    nullif(trim(input.full_name), '') as full_name,
    nullif(trim(input.phone), '') as phone,
    nullif(trim(input.company), '') as company,
    nullif(trim(input.notes), '') as notes,
    input.merged_user_id,
    auth.uid() as imported_by
  from jsonb_to_recordset(p_rows) as input(
    email text,
    full_name text,
    phone text,
    company text,
    notes text,
    merged_user_id uuid
  )
  where nullif(trim(input.email), '') is not null
  on conflict (email) do update
  set
    full_name = coalesce(excluded.full_name, public.prospect_imports.full_name),
    phone = coalesce(excluded.phone, public.prospect_imports.phone),
    company = coalesce(excluded.company, public.prospect_imports.company),
    notes = coalesce(excluded.notes, public.prospect_imports.notes),
    merged_user_id = coalesce(excluded.merged_user_id, public.prospect_imports.merged_user_id),
    imported_by = auth.uid(),
    updated_at = timezone('utc', now());

  get diagnostics affected_rows = row_count;
  return affected_rows;
end;
$$;

revoke all on function public.upsert_prospect_imports(jsonb) from public;
grant execute on function public.upsert_prospect_imports(jsonb) to authenticated;

create or replace function public.super_admin_update_account(
  p_account_id uuid,
  p_full_name text default null,
  p_phone text default null,
  p_role text default null,
  p_org_id uuid default null,
  p_org_name text default null
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  normalized_full_name text := nullif(trim(p_full_name), '');
  normalized_phone text := nullif(trim(p_phone), '');
  normalized_role text := case
    when nullif(trim(p_role), '') in ('user', 'admin') then nullif(trim(p_role), '')
    else null
  end;
  normalized_org_name text := nullif(trim(p_org_name), '');
begin
  if not public.is_super_admin() then
    raise exception 'Access denied';
  end if;

  update auth.users
  set raw_user_meta_data = case
    when normalized_full_name is null then raw_user_meta_data
    else jsonb_set(
      jsonb_set(coalesce(raw_user_meta_data, '{}'::jsonb), '{full_name}', to_jsonb(normalized_full_name), true),
      '{name}',
      to_jsonb(normalized_full_name),
      true
    )
  end
  where id = p_account_id;

  update public.profiles
  set
    phone = coalesce(normalized_phone, phone),
    role = coalesce(normalized_role, role)
  where id = p_account_id;

  if p_org_id is not null and normalized_org_name is not null then
    update public.orgs
    set
      name = normalized_org_name
    where id = p_org_id;
  end if;
end;
$$;

revoke all on function public.super_admin_update_account(uuid, text, text, text, uuid, text) from public;
grant execute on function public.super_admin_update_account(uuid, text, text, text, uuid, text) to authenticated;

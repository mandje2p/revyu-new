create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin()
    or exists (
      select 1
      from public.memberships m
      where m.org_id = p_org_id
        and m.user_id = auth.uid()
        and m.role in ('owner', 'admin')
    );
$$;

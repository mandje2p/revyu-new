create table if not exists public.org_billing_subscriptions (
  org_id uuid primary key references public.orgs(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_checkout_session_id text,
  stripe_price_id text,
  stripe_product_id text,
  plan_name text,
  subscription_status text not null default 'inactive',
  amount_cents integer,
  currency text,
  billing_interval text,
  cancel_at_period_end boolean not null default false,
  current_period_start timestamptz,
  current_period_end timestamptz,
  next_billing_at timestamptz,
  checkout_completed_at timestamptz,
  latest_invoice_id text,
  latest_invoice_status text,
  last_webhook_event_id text,
  last_webhook_event_type text,
  last_webhook_received_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.org_billing_subscriptions enable row level security;

drop policy if exists org_billing_subscriptions_select_member on public.org_billing_subscriptions;
create policy org_billing_subscriptions_select_member
on public.org_billing_subscriptions
for select
to authenticated
using (public.is_org_member(org_id));

create or replace function public.set_org_billing_subscriptions_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_org_billing_subscriptions_updated_at on public.org_billing_subscriptions;
create trigger set_org_billing_subscriptions_updated_at
before update on public.org_billing_subscriptions
for each row
execute function public.set_org_billing_subscriptions_updated_at();

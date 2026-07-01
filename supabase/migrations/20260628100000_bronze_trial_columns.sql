alter table public.org_billing_subscriptions
  add column if not exists bronze_trial_started_at timestamptz,
  add column if not exists bronze_trial_ends_at timestamptz,
  add column if not exists bronze_trial_origin text;

comment on column public.org_billing_subscriptions.bronze_trial_started_at is
  'Date de début de la période d''essai gratuite Bronze (sans carte bancaire).';
comment on column public.org_billing_subscriptions.bronze_trial_ends_at is
  'Date de fin de la période d''essai gratuite Bronze. Au-delà, l''accès aux fonctionnalités premium est restreint.';
comment on column public.org_billing_subscriptions.bronze_trial_origin is
  'Canal d''activation du Bronze (''self_serve'' via /api/start-bronze-trial, ''stripe'' pour les essais Stripe, etc.).';

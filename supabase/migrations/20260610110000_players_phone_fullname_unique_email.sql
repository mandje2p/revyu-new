-- Ajout champs d'identité complémentaires sur players + unicité d'email (par org)

alter table public.players
  add column if not exists full_name text null,
  add column if not exists phone text null;

-- Sécurise la migration si des doublons d'email existent déjà (par org) :
-- on conserve le plus ancien et on "libère" les autres en mettant email à NULL.
with ranked as (
  select id,
    row_number() over (partition by org_id, email order by created_at asc) as rn
  from public.players
  where email is not null
)
update public.players p
set email = null
from ranked r
where p.id = r.id
  and r.rn > 1;

-- Unicité email : multi-tenant => unique (org_id, email).
-- Note : plusieurs NULL sont autorisés par Postgres.
create unique index if not exists players_org_email_uidx on public.players (org_id, email);

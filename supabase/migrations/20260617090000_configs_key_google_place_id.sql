-- Ajoute une colonne `key` (optionnelle) à `public.configs` afin de supporter des configs
-- "key/value" au niveau organisation, sans impacter les configs versionnées par jeu.
--
-- Exemple d'usage : key = 'revyu.google.place_id.v1', data = { "placeId": "ChIJ..." }

alter table public.configs
add column if not exists key text null;

create index if not exists configs_org_id_key_idx on public.configs(org_id, key);


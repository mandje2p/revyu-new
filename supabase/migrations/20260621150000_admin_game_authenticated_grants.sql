-- Restaure les privilèges SQL requis par les écrans admin après le durcissement RLS :
-- les policies filtrent l'accès, mais le rôle `authenticated` doit aussi conserver les
-- droits CRUD Postgres pour lire/mettre à jour `games`, `configs`, `prizes` et `actions`.
grant select, insert, update, delete on table public.games to authenticated;
grant select, insert, update, delete on table public.configs to authenticated;
grant select, insert, update, delete on table public.prizes to authenticated;
grant select, insert, update, delete on table public.actions to authenticated;

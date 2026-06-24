revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from public;
revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from anon;
revoke all on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) from authenticated;
grant execute on function public.log_public_spin(uuid, text, text, text, text, jsonb, boolean, jsonb) to service_role;

create or replace function delete_me() returns void language sql security definer set search_path='' as $$ delete from auth.users where id=auth.uid() $$;
create or replace function reset_token() returns void language sql security definer set search_path=public as $$ update profiles set token=replace(gen_random_uuid()::text,'-','') where id=auth.uid() $$;
revoke execute on function delete_me(), reset_token(), admin_users(), admin_pause(uuid,bool) from public, anon;
grant execute on function delete_me(), reset_token(), admin_users(), admin_pause(uuid,bool) to authenticated;
notify pgrst, 'reload schema';

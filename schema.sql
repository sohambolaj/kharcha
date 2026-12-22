create table profiles(id uuid primary key references auth.users on delete cascade, token text unique not null default replace(gen_random_uuid()::text,'-',''), is_admin bool not null default false, paused bool not null default false);
create table tx(id bigint generated always as identity primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade, receiver text not null, amount numeric not null check(amount>0), share numeric, day date not null default current_date, ref text, account text, unique(user_id,ref));
create table labels(user_id uuid default auth.uid() references auth.users on delete cascade, receiver text, name text not null, primary key(user_id,receiver));
create table budgets(user_id uuid default auth.uid() references auth.users on delete cascade, name text, amount numeric not null, primary key(user_id,name));
create table owed(id bigint generated always as identity primary key, user_id uuid not null default auth.uid() references auth.users on delete cascade, friend text not null, amount numeric not null, note text, settled bool not null default false);

alter table profiles enable row level security;
create policy own on profiles for select using(id=auth.uid());
do $$ declare t text; begin foreach t in array array['tx','labels','budgets','owed'] loop
execute format('alter table %I enable row level security',t);
execute format('create policy own on %I for all using(user_id=auth.uid()) with check(user_id=auth.uid())',t);
end loop; end $$;

create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id) values(new.id); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
insert into profiles(id) select id from auth.users on conflict do nothing;

create function ingest(p_token text,p_sms text) returns text language plpgsql security definer set search_path=public as $$
declare u uuid; m text[]; n int;
begin
 select id into u from profiles where token=p_token and not paused;
 if u is null then return 'invalid'; end if;
 m:=regexp_match(p_sms,'A/c (\w+) debited by Rs\.? ?([0-9,.]+) for UPI payment to (.+?) on (\d{2}-[A-Za-z]{3}-\d{2}).*?RRN: ?(\d+)','i');
 if m is null then return 'ignored'; end if;
 insert into tx(user_id,account,amount,receiver,day,ref) values(u,m[1],replace(m[2],',','')::numeric,trim(m[3]),to_date(m[4],'DD-Mon-YY'),m[5]) on conflict do nothing;
 get diagnostics n=row_count;
 return case when n=1 then 'added' else 'duplicate' end;
end $$;

create function admin_users() returns table(id uuid,email text,payments bigint,paused bool) language sql security definer set search_path=public as $$
select p.id,u.email::text,(select count(*) from tx where tx.user_id=p.id),p.paused from profiles p join auth.users u on u.id=p.id
where exists(select 1 from profiles a where a.id=auth.uid() and a.is_admin) $$;
create function admin_pause(p_id uuid,p_paused bool) returns void language sql security definer set search_path=public as $$
update profiles set paused=p_paused where id=p_id and exists(select 1 from profiles a where a.id=auth.uid() and a.is_admin) $$;

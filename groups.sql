alter table owed add column if not exists i_owe bool not null default false;
create table if not exists groups(id uuid primary key default gen_random_uuid(), name text not null check(char_length(name) between 1 and 60), invite text unique not null default replace(gen_random_uuid()::text,'-',''));
create table if not exists members(group_id uuid references groups on delete cascade, user_id uuid references auth.users on delete cascade, name text not null check(char_length(name) between 1 and 40), primary key(group_id,user_id));
create table if not exists gx(id bigint generated always as identity primary key, group_id uuid not null references groups on delete cascade, created_by uuid not null, payer uuid not null, note text not null check(char_length(note)<=80), amount numeric not null check(amount>0), day date not null default current_date, tx_id bigint references tx on delete set null, settlement bool not null default false, confirmed bool not null default true);
create table if not exists shares(gx_id bigint references gx on delete cascade, user_id uuid, amount numeric not null check(amount>=0), primary key(gx_id,user_id));
create or replace function in_group(g uuid,u uuid default auth.uid()) returns bool language sql stable security definer set search_path=public as $$ select exists(select 1 from members where group_id=g and user_id=u) $$;
alter table groups enable row level security; alter table members enable row level security; alter table gx enable row level security; alter table shares enable row level security;
drop policy if exists see on groups; create policy see on groups for select using(in_group(id));
drop policy if exists see on members; create policy see on members for select using(in_group(group_id));
drop policy if exists see on gx; create policy see on gx for select using(in_group(group_id));
drop policy if exists see on shares; create policy see on shares for select using(exists(select 1 from gx where gx.id=gx_id));

create or replace function create_group(p_name text,p_me text) returns uuid language plpgsql security definer set search_path=public as $$
declare g uuid; begin
 insert into groups(name) values(p_name) returning id into g;
 insert into members values(g,auth.uid(),p_me); return g; end $$;
create or replace function join_group(p_code text,p_me text) returns uuid language plpgsql security definer set search_path=public as $$
declare g uuid; begin
 select id into g from groups where invite=p_code;
 if g is null or (select count(*) from members where group_id=g)>=50 then raise exception 'bad invite'; end if;
 insert into members values(g,auth.uid(),p_me) on conflict do nothing; return g; end $$;
create or replace function link_tx(p_gx bigint,p_tx bigint) returns void language plpgsql security definer set search_path=public as $$
declare e gx; begin
 select * into e from gx where id=p_gx and payer=auth.uid() and tx_id is null and not settlement and in_group(group_id);
 if e.id is null then raise exception 'not allowed'; end if;
 update tx set share=coalesce((select amount from shares where gx_id=e.id and user_id=auth.uid()),0) where id=p_tx and user_id=auth.uid() and share is null and amount=e.amount;
 if not found then raise exception 'payment does not match'; end if;
 update gx set tx_id=p_tx where id=p_gx; end $$;
create or replace function add_expense(p_group uuid,p_payer uuid,p_note text,p_amount numeric,p_day date,p_shares jsonb,p_tx bigint) returns void language plpgsql security definer set search_path=public as $$
declare e bigint; begin
 if not in_group(p_group) or not in_group(p_group,p_payer)
  or exists(select 1 from jsonb_each_text(p_shares) s where not in_group(p_group,s.key::uuid))
  or (select sum(value::numeric) from jsonb_each_text(p_shares)) is distinct from p_amount then raise exception 'not allowed'; end if;
 insert into gx(group_id,created_by,payer,note,amount,day) values(p_group,auth.uid(),p_payer,p_note,p_amount,p_day) returning id into e;
 insert into shares select e,key::uuid,value::numeric from jsonb_each_text(p_shares);
 if p_tx is not null then perform link_tx(e,p_tx); end if; end $$;
create or replace function settle(p_group uuid,p_from uuid,p_to uuid,p_amount numeric,p_tx bigint) returns void language plpgsql security definer set search_path=public as $$
declare e bigint; begin
 if auth.uid() is null or auth.uid() not in(p_from,p_to) or p_from=p_to or not in_group(p_group) or not in_group(p_group,p_from) or not in_group(p_group,p_to) then raise exception 'not allowed'; end if;
 if p_tx is not null then
  update tx set ignored=true where id=p_tx and user_id=auth.uid() and auth.uid()=p_from;
  if not found then p_tx:=null; end if; end if;
 insert into gx(group_id,created_by,payer,note,amount,tx_id,settlement,confirmed) values(p_group,auth.uid(),p_from,'Payment',p_amount,p_tx,true,auth.uid()=p_to) returning id into e;
 insert into shares values(e,p_to,p_amount); end $$;
create or replace function confirm_payment(p_id bigint) returns void language sql security definer set search_path=public as $$
 update gx set confirmed=true where id=p_id and settlement and in_group(group_id) and exists(select 1 from shares where gx_id=p_id and user_id=auth.uid()) $$;
create or replace function delete_gx(p_id bigint) returns void language plpgsql security definer set search_path=public as $$
declare e gx; begin
 select * into e from gx where id=p_id and created_by=auth.uid() and in_group(group_id);
 if e.id is null then raise exception 'not allowed'; end if;
 if e.settlement then update tx set ignored=false where id=e.tx_id; else update tx set share=null where id=e.tx_id; end if;
 delete from gx where id=p_id; end $$;
do $$ declare f text; begin foreach f in array array['create_group(text,text)','join_group(text,text)','link_tx(bigint,bigint)','add_expense(uuid,uuid,text,numeric,date,jsonb,bigint)','settle(uuid,uuid,uuid,numeric,bigint)','confirm_payment(bigint)','delete_gx(bigint)'] loop
 execute 'revoke execute on function '||f||' from public, anon'; execute 'grant execute on function '||f||' to authenticated'; end loop; end $$;
notify pgrst, 'reload schema';

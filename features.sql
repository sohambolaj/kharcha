alter table tx add column if not exists not_repay bool not null default false;
alter table owed add column if not exists paid_tx bigint, add column if not exists settled_on date;
alter table gx add column if not exists created timestamptz not null default now();
alter table profiles add column if not exists seen timestamptz not null default now();
create table if not exists messages(id bigint generated always as identity primary key, group_id uuid not null references groups on delete cascade, user_id uuid not null default auth.uid() references auth.users on delete cascade, body text not null check(char_length(body) between 1 and 500), created timestamptz not null default now());
alter table messages enable row level security;
drop policy if exists see on messages; create policy see on messages for select using(in_group(group_id));
drop policy if exists send on messages; create policy send on messages for insert with check(user_id=auth.uid() and in_group(group_id));
revoke insert on messages from authenticated; grant insert(group_id,body) on messages to authenticated;
do $$ begin alter publication supabase_realtime add table messages; exception when others then raise notice 'realtime: %',sqlerrm; end $$;
create table if not exists alerted(user_id uuid references auth.users on delete cascade, key text, primary key(user_id,key));
alter table alerted enable row level security;
create or replace function edit_expense(p_id bigint,p_group uuid,p_payer uuid,p_note text,p_amount numeric,p_day date,p_shares jsonb,p_tx bigint) returns void language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from gx where id=p_id and group_id=p_group and not settlement) then raise exception 'not allowed'; end if;
 perform delete_gx(p_id); perform add_expense(p_group,p_payer,p_note,p_amount,p_day,p_shares,p_tx); end $$;
create or replace function link_payment(p_gx bigint,p_tx bigint) returns void language plpgsql security definer set search_path=public as $$
begin
 update tx set ignored=true where id=p_tx and user_id=auth.uid() and amount=(select amount from gx where id=p_gx and settlement and payer=auth.uid() and tx_id is null);
 if not found then raise exception 'not allowed'; end if;
 update gx set tx_id=p_tx where id=p_gx; end $$;
create or replace function alerts(p_token text) returns text[] language plpgsql security definer set search_path=public as $$
declare u uuid; since timestamptz; out text[]:='{}'; r record; k text; n int;
begin
 select id,seen into u,since from profiles where token=p_token;
 if u is null then return out; end if;
 for r in select g.name,e.note from gx e join groups g on g.id=e.group_id where e.created>since and e.created_by<>u and in_group(e.group_id,u) limit 5 loop out:=out||(r.name||': new entry, '||r.note); end loop;
 for r in select distinct g.name from messages m join groups g on g.id=m.group_id where m.created>since and m.user_id<>u and in_group(m.group_id,u) loop out:=out||('New message in '||r.name); end loop;
 for r in select b.name,b.amount lim,
   coalesce((select sum(coalesce(t.share,t.amount)) from tx t join labels l on l.user_id=t.user_id and l.receiver=t.receiver where t.user_id=u and not t.ignored and lower(l.name)=lower(b.name) and date_trunc('month',t.day)=date_trunc('month',current_date)),0)
   +coalesce((select sum(s.amount) from shares s join gx e on e.id=s.gx_id where s.user_id=u and not e.settlement and not(e.payer=u and e.tx_id is not null) and lower(e.note)=lower(b.name) and date_trunc('month',e.day)=date_trunc('month',current_date)),0) spent
   from budgets b where b.user_id=u loop
  if r.spent>=.8*r.lim then
   k:=to_char(current_date,'YYYY-MM')||r.name||(r.spent>=r.lim)::text;
   insert into alerted values(u,k) on conflict do nothing; get diagnostics n=row_count;
   if n=1 then out:=out||(r.name||' budget: '||round(100*r.spent/r.lim)||'% used'); end if;
  end if; end loop;
 update profiles set seen=now() where id=u; return out; end $$;
revoke execute on function edit_expense(bigint,uuid,uuid,text,numeric,date,jsonb,bigint), link_payment(bigint,bigint) from public,anon;
grant execute on function edit_expense(bigint,uuid,uuid,text,numeric,date,jsonb,bigint), link_payment(bigint,bigint) to authenticated;
notify pgrst, 'reload schema';

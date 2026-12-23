alter table tx add column if not exists created timestamptz not null default now();
alter table tx drop constraint if exists tx_len; alter table tx add constraint tx_len check(char_length(receiver)<=200) not valid;
alter table labels drop constraint if exists labels_len; alter table labels add constraint labels_len check(char_length(name)<=80) not valid;
alter table budgets drop constraint if exists budgets_len; alter table budgets add constraint budgets_len check(char_length(name)<=80) not valid;
alter table owed drop constraint if exists owed_len; alter table owed add constraint owed_len check(char_length(friend)<=80) not valid;
create or replace function ingest(p_token text,p_sms text) returns text language plpgsql security definer set search_path=public as $$
declare u uuid; m text[]; n int;
begin
 if char_length(p_sms)>500 then return 'ignored'; end if;
 select id into u from profiles where token=p_token and not paused;
 if u is null then return 'invalid'; end if;
 if (select count(*) from tx where user_id=u and created>now()-interval '1 day')>=500 then return 'limited'; end if;
 m:=regexp_match(p_sms,'A/c (\w+) debited by Rs\.? ?([0-9,.]+) for UPI payment to (.+?) on (\d{2}-[A-Za-z]{3}-\d{2}).*?RRN: ?(\d+)','i');
 if m is null then return 'ignored'; end if;
 insert into tx(user_id,account,amount,receiver,day,ref) values(u,m[1],replace(m[2],',','')::numeric,trim(m[3]),to_date(m[4],'DD-Mon-YY'),m[5]) on conflict do nothing;
 get diagnostics n=row_count;
 return case when n=1 then 'added' else 'duplicate' end;
end $$;
notify pgrst, 'reload schema';

alter table tx add column if not exists sw bigint;
alter table tx add column if not exists ignored bool not null default false;

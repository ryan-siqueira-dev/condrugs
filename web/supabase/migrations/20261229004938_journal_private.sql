create role condrugs_app login nosuperuser nocreatedb nocreaterole noinherit;
create schema condrugs;
revoke all on schema condrugs from public, anon, authenticated;
grant usage on schema condrugs to condrugs_app;

create table condrugs.journal (
  id integer primary key check(id=1),
  revision uuid not null,
  payload text not null
);
create table condrugs.devices (digest text primary key, expires bigint not null);
create table condrugs.revoked (digest text primary key, expires bigint not null);
create table condrugs.attempts (digest text primary key, expires bigint not null, hits integer not null);
create table condrugs.history (day date primary key, revision uuid not null, payload text not null);
alter table condrugs.history enable row level security;
do $$
declare t text;
begin
  foreach t in array array['journal','devices','revoked','attempts'] loop
    execute format('alter table condrugs.%I enable row level security', t);
    execute format('create policy backend on condrugs.%I to condrugs_app using (true) with check (true)', t);
  end loop;
end $$;
grant select, update(revision,payload) on condrugs.journal to condrugs_app;
grant select, insert, update, delete on condrugs.devices, condrugs.revoked, condrugs.attempts to condrugs_app;

-- Save the first pre-edit snapshot per day, outside the application's grants.
create function condrugs.snapshot() returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  insert into condrugs.history values (current_date, old.revision, old.payload)
    on conflict do nothing;
  delete from condrugs.history where day <= current_date - 30;
  return new;
end $$;
revoke all on function condrugs.snapshot() from public, anon, authenticated;
create trigger journal_backup before update on condrugs.journal
for each row execute function condrugs.snapshot();

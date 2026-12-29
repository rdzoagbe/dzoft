-- Phase 1 safety & truth (29 Dec 2026): version / actor tracking, ADDITIVE ONLY.
-- NOT applied from code: Roland applies it (after the restore drill, #72), then the
-- pages start version-checking automatically. Before it, every page works as today
-- (sb.updateVersioned falls back to the plain update when row_version is absent).
--
-- What it adds, on the three owner-edited tables (quotes = devis AND projet):
--   row_version  optimistic-concurrency counter, bumped by trigger on every UPDATE,
--                never settable by the client (the trigger overwrites any value sent)
--   updated_by   auth.uid() of the last writer (null for service/portal writes)
--   updated_actor 'owner' | 'client' | 'system' — who, in plain words, for the
--                future collaborator/activity work (Phase 4); no new permission
--   updated_at   quotes already has it (touch trigger); clients/leads gain it
-- RLS is untouched: same owner-or-nothing policies, same RPCs. The trigger only
-- stamps the row being written; it reads auth.uid()/is_owner() of the caller.
-- Existing rows: row_version starts at 1, actor 'system' until their next write.
-- Note: quotes.version (quote-workspace migration) is the CLIENT-facing quote
-- version (v1/v2 duplicate); row_version is the internal write counter. Different
-- things, deliberately different names.

alter table public.quotes  add column if not exists row_version bigint not null default 1;
alter table public.quotes  add column if not exists updated_by uuid;
alter table public.quotes  add column if not exists updated_actor text not null default 'system';
alter table public.clients add column if not exists row_version bigint not null default 1;
alter table public.clients add column if not exists updated_by uuid;
alter table public.clients add column if not exists updated_actor text not null default 'system';
alter table public.clients add column if not exists updated_at timestamptz not null default now();
alter table public.leads   add column if not exists row_version bigint not null default 1;
alter table public.leads   add column if not exists updated_by uuid;
alter table public.leads   add column if not exists updated_actor text not null default 'system';
alter table public.leads   add column if not exists updated_at timestamptz not null default now();

alter table public.quotes  drop constraint if exists quotes_row_version_positive;
alter table public.quotes  add constraint quotes_row_version_positive check (row_version >= 1);
alter table public.clients drop constraint if exists clients_row_version_positive;
alter table public.clients add constraint clients_row_version_positive check (row_version >= 1);
alter table public.leads   drop constraint if exists leads_row_version_positive;
alter table public.leads   add constraint leads_row_version_positive check (row_version >= 1);
alter table public.quotes  drop constraint if exists quotes_updated_actor_known;
alter table public.quotes  add constraint quotes_updated_actor_known
  check (updated_actor in ('owner','client','system'));
alter table public.clients drop constraint if exists clients_updated_actor_known;
alter table public.clients add constraint clients_updated_actor_known
  check (updated_actor in ('owner','client','system'));
alter table public.leads   drop constraint if exists leads_updated_actor_known;
alter table public.leads   add constraint leads_updated_actor_known
  check (updated_actor in ('owner','client','system'));

comment on column public.quotes.row_version is 'Internal write counter for optimistic concurrency (not the client-facing quote version). Bumped by trigger.';
comment on column public.quotes.updated_by is 'auth.uid() of the last writer; null for service/portal writes.';
comment on column public.quotes.updated_actor is 'owner | client | system: who last wrote this row.';
comment on column public.clients.row_version is 'Internal write counter for optimistic concurrency. Bumped by trigger.';
comment on column public.clients.updated_by is 'auth.uid() of the last writer; null for service/portal writes.';
comment on column public.clients.updated_actor is 'owner | client | system: who last wrote this row.';
comment on column public.leads.row_version is 'Internal write counter for optimistic concurrency. Bumped by trigger.';
comment on column public.leads.updated_by is 'auth.uid() of the last writer; null for service/portal writes.';
comment on column public.leads.updated_actor is 'owner | client | system: who last wrote this row.';

create or replace function private.stamp_row_version()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
begin
  if tg_op = 'INSERT' then
    new.row_version := 1;
  else
    -- Always old+1: a client can never forge or rewind the counter.
    new.row_version := coalesce(old.row_version, 1) + 1;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  new.updated_actor := case
    when auth.uid() is not null and public.is_owner() then 'owner'
    when auth.uid() is not null then 'client'
    else 'system'
  end;
  return new;
end
$function$;
revoke all on function private.stamp_row_version() from public, anon, authenticated;

-- zz_ so it runs after the existing BEFORE UPDATE guards/touch on quotes.
drop trigger if exists zz_stamp_row_version on public.quotes;
create trigger zz_stamp_row_version
  before insert or update on public.quotes
  for each row execute function private.stamp_row_version();
drop trigger if exists zz_stamp_row_version on public.clients;
create trigger zz_stamp_row_version
  before insert or update on public.clients
  for each row execute function private.stamp_row_version();
drop trigger if exists zz_stamp_row_version on public.leads;
create trigger zz_stamp_row_version
  before insert or update on public.leads
  for each row execute function private.stamp_row_version();

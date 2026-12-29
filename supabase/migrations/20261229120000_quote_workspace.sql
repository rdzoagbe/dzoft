-- Devis workspace (29 Dec 2026, approved mockup): ADDITIVE ONLY.
-- Nothing is rewritten: existing quotes keep working before and after this migration.
-- The app already derives brouillon/envoyé/vu/accepté/refusé/expiré and the version lock
-- from status/shared/sent_at/accepted_at/validity + data.qw. These columns only make
-- « vu » and version history first-class and server-recorded:
--   viewed_at      first time the client opened the quote in their space (« vu »)
--   version        quote version number (1 = original; a revision is a NEW row, v+1)
--   supersedes_id  the previous version row this quote revises (never edited in place)
--   sent_snapshot  exact data locked at send time (audit; data.qw.lockedAt mirrors it)
--   brief_snapshot private brief + analysis questions at creation (never sent to client:
--                  portal_data lists its fields explicitly and does not include it)
-- Apply BEFORE relying on « vu »; the pages degrade gracefully without it
-- (the mark-viewed call fails silently, statuses still derive).
alter table public.quotes add column if not exists viewed_at timestamptz;
alter table public.quotes add column if not exists version integer not null default 1;
alter table public.quotes add column if not exists supersedes_id uuid;
alter table public.quotes add column if not exists sent_snapshot jsonb;
alter table public.quotes add column if not exists brief_snapshot jsonb;

alter table public.quotes drop constraint if exists quotes_version_positive;
alter table public.quotes add constraint quotes_version_positive check (version >= 1);
alter table public.quotes drop constraint if exists quotes_supersedes_id_fkey;
alter table public.quotes add constraint quotes_supersedes_id_fkey
  foreign key (supersedes_id) references public.quotes(id) on delete set null;
alter table public.quotes drop constraint if exists quotes_supersedes_not_itself;
alter table public.quotes add constraint quotes_supersedes_not_itself
  check (supersedes_id is null or supersedes_id <> id);
create index if not exists quotes_supersedes_id_idx
  on public.quotes (supersedes_id) where supersedes_id is not null;

comment on column public.quotes.viewed_at is 'First time the client opened this quote in their space. Owner-visible « vu » status.';
comment on column public.quotes.version is 'Quote version (1 = original). A revision is a new row with version+1; the sent version is never edited.';
comment on column public.quotes.supersedes_id is 'Previous version row this quote revises, if any.';
comment on column public.quotes.sent_snapshot is 'Exact quote data locked when this version was sent (audit copy).';
comment on column public.quotes.brief_snapshot is 'Private brief and missing-info questions at creation. Never returned to the client.';

-- « Vu » marking: the client (account or secret link) can only stamp their own
-- shared, not-yet-accepted quote, once. No other field is writable through here.
create or replace function private.mark_quote_viewed(p_client uuid, p_quote uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare q public.quotes;
begin
  if p_client is null then raise exception 'non connecté'; end if;
  update public.quotes
     set viewed_at = coalesce(viewed_at, now())
   where id = p_quote and client_id = p_client and shared and deleted_at is null
  returning * into q;
  if not found then raise exception 'devis indisponible'; end if;
  return jsonb_build_object('ok', true, 'viewed_at', q.viewed_at);
end
$function$;
revoke all on function private.mark_quote_viewed(uuid, uuid) from public, anon, authenticated;

create or replace function public.my_mark_quote_viewed(p_quote uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
begin
  return private.mark_quote_viewed(public.my_client(), p_quote);
end
$function$;

create or replace function public.portal_mark_quote_viewed(p_token uuid, p_quote uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare cid uuid;
begin
  select id into cid from public.clients where portal_token = p_token;
  if cid is null then raise exception 'lien invalide'; end if;
  return private.mark_quote_viewed(cid, p_quote);
end
$function$;

revoke all on function public.my_mark_quote_viewed(uuid) from public, anon;
grant execute on function public.my_mark_quote_viewed(uuid) to authenticated;
revoke all on function public.portal_mark_quote_viewed(uuid, uuid) from public;
grant execute on function public.portal_mark_quote_viewed(uuid, uuid) to anon, authenticated;

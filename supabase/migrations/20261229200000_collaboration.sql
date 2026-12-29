-- Phase 4 collaboration (29 Dec 2026, approved plan): ADDITIVE ONLY.
-- NOT applied from code: Roland applies it after the restore drill (#72),
-- like Phase 1/2/3. Design: docs/phase4-collaboration.md.
--
-- What this does: creates the team tables and capability helpers.
-- What this deliberately does NOT do: change any existing table, policy
-- or RPC. is_owner() still gates everything that exists today, so applying
-- this file grants a second person NOTHING by itself. Access opens only
-- in later, separate migrations that swap one surface at a time from
-- is_owner() to public.team_can('<capability>') with its own tests.
--
-- Tables:
--   team_members      one row per person (owner row seeded from the
--                     existing owner claim on first read, never by hand)
--   team_invitations  e-mail invite, role+scope up front, token HASH only,
--                     7-day expiry, single use, revocable
--   assignments       who owns a dossier/quote/project/lead right now
--   comments          internal (default) or client-visible, plain text
--   activity_log      append-only, actor-stamped (no update/delete policy)
-- Roles: owner (everything) / pm (day-to-day client work) / viewer
-- (read + comment). Scope: 'all' or 'assigned'. Mirrors
-- assets/collaboration.js — keep the two in step.

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique,                       -- auth.users id once accepted
  email text not null check (email = lower(email) and email like '%@%.%'),
  display_name text check (char_length(display_name) <= 80),
  role text not null check (role in ('owner','pm','viewer')),
  scope text not null default 'all' check (scope in ('all','assigned')),
  status text not null default 'active' check (status in ('active','revoked')),
  invited_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint team_owner_scope check (role <> 'owner' or scope = 'all')
);
create unique index if not exists team_members_email_active
  on public.team_members (email) where status = 'active';

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and email like '%@%.%'),
  role text not null check (role in ('pm','viewer')),  -- owner is never invited
  scope text not null default 'all' check (scope in ('all','assigned')),
  token_hash text not null unique check (char_length(token_hash) = 64),
  invited_by uuid references public.team_members(id),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  accepted_user_id uuid,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('client','quote','lead')),
  subject_id uuid not null,
  member_id uuid not null references public.team_members(id),
  assigned_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  unique (subject_type, subject_id)          -- one owner of the next action
);
create index if not exists assignments_member_idx on public.assignments (member_id);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('client','quote','lead')),
  subject_id uuid not null,
  author_id uuid not null references public.team_members(id),
  visibility text not null default 'internal' check (visibility in ('internal','client')),
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index if not exists comments_subject_idx
  on public.comments (subject_type, subject_id, created_at);

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.team_members(id),
  kind text not null check (kind in ('assigned','unassigned','commented',
    'status','sent','accepted','payment','document','invite','role','step-up')),
  subject_type text check (subject_type in ('client','quote','lead','team')),
  subject_id uuid,
  visibility text not null default 'internal' check (visibility in ('internal','client')),
  detail text check (char_length(detail) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists activity_subject_idx
  on public.activity_log (subject_type, subject_id, created_at desc);

-- ---------- capability helpers (the future RLS swap target) ----------
-- Current member for the signed-in user, or null. The existing owner
-- claim still counts as owner even before a team_members row exists, so
-- nothing changes for Roland on day one.
create or replace function public.my_team_member()
returns public.team_members
language sql stable security definer set search_path = public as $$
  select m.* from public.team_members m
   where m.status = 'active'
     and (m.user_id = auth.uid()
          or (public.is_owner() and m.role = 'owner'))
   order by (m.role = 'owner') desc
   limit 1
$$;

create or replace function public.team_can(cap text)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare m public.team_members;
begin
  if public.is_owner() then return true; end if;   -- unchanged today
  m := public.my_team_member();
  if m.id is null then return false; end if;
  return case m.role
    when 'owner' then true
    when 'pm' then cap = any (array[
      'dossier.read','dossier.edit','quote.read','quote.edit','quote.send',
      'project.read','project.edit','message.read','message.send',
      'document.read','document.upload','brand.read','brand.edit',
      'comment.write','assign','activity.read','finance.read'])
    when 'viewer' then cap = any (array[
      'dossier.read','quote.read','project.read','message.read',
      'document.read','brand.read','comment.write','activity.read'])
    else false end;
end $$;

-- Subject-level scope: capability alone is never enough. A member with
-- scope='assigned' may only touch rows whose subject is assigned to
-- them; scope='all' and the owner pass. 'team'/null subjects (invite,
-- role events) are scope='all'/owner only. Security definer so the
-- assignments lookup does not recurse into assignments RLS.
create or replace function public.team_scope_allows(p_subject_type text, p_subject_id uuid)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare m public.team_members;
begin
  if public.is_owner() then return true; end if;
  m := public.my_team_member();
  if m.id is null then return false; end if;
  if m.scope = 'all' then return true; end if;
  if p_subject_type is null or p_subject_id is null
     or p_subject_type not in ('client','quote','lead') then
    return false;
  end if;
  return exists (select 1 from public.assignments a
    where a.subject_type = p_subject_type
      and a.subject_id = p_subject_id
      and a.member_id = m.id);
end $$;

-- Sensitive actions (team, finance writes, backup, legal, prices) need a
-- fresh step-up on top of the capability. The step-up itself (re-auth via
-- magic link / passkey, 10-minute window) is enforced by the edge layer
-- in a later stage; this list is the single source both sides read.
create or replace function public.team_step_up_actions()
returns text[] language sql immutable as $$
  select array['team.invite','team.role','team.revoke','finance.record',
    'finance.correct','backup.export','backup.restore','legal.edit',
    'catalogue.price','account.delete']
$$;

-- ---------- RLS: owner-only until each surface is migrated ----------
-- Team tables themselves: owner full access; a member may read their own
-- row and the roster (names/roles only matter for assignment pickers).
-- Member reads of assignments/comments/activity additionally require
-- team_scope_allows(subject): an assigned-scope member never reads
-- another dossier's internal comments or activity.
-- activity_log gets no update/delete policy for anyone: append-only.
alter table public.team_members enable row level security;
alter table public.team_invitations enable row level security;
alter table public.assignments enable row level security;
alter table public.comments enable row level security;
alter table public.activity_log enable row level security;

drop policy if exists team_members_owner on public.team_members;
create policy team_members_owner on public.team_members
  using (public.is_owner()) with check (public.is_owner());
drop policy if exists team_members_roster_read on public.team_members;
create policy team_members_roster_read on public.team_members
  for select using ((public.my_team_member()).id is not null);

drop policy if exists team_invitations_owner on public.team_invitations;
create policy team_invitations_owner on public.team_invitations
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists assignments_owner on public.assignments;
create policy assignments_owner on public.assignments
  using (public.is_owner()) with check (public.is_owner());
drop policy if exists assignments_member_read on public.assignments;
create policy assignments_member_read on public.assignments
  for select using (public.team_can('dossier.read')
    and public.team_scope_allows(subject_type, subject_id));

drop policy if exists comments_owner on public.comments;
create policy comments_owner on public.comments
  using (public.is_owner()) with check (public.is_owner());
drop policy if exists comments_member_read on public.comments;
create policy comments_member_read on public.comments
  for select using (public.team_can('activity.read')
    and (author_id = (public.my_team_member()).id
      or public.team_scope_allows(subject_type, subject_id)));

drop policy if exists activity_owner_read on public.activity_log;
create policy activity_owner_read on public.activity_log
  for select using (public.is_owner()
    or (public.team_can('activity.read')
      and (actor_id = (public.my_team_member()).id
        or public.team_scope_allows(subject_type, subject_id))));
drop policy if exists activity_append on public.activity_log;
create policy activity_append on public.activity_log
  for insert with check (public.is_owner()
    or (actor_id = (public.my_team_member()).id
      and public.team_scope_allows(subject_type, subject_id)));
-- No update/delete policies on activity_log, by design.

revoke all on public.team_members, public.team_invitations,
  public.assignments, public.comments, public.activity_log from anon;
grant select, insert, update, delete on public.team_members,
  public.team_invitations, public.assignments, public.comments
  to authenticated;
grant select, insert on public.activity_log to authenticated;

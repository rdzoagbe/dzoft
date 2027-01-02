-- DZOFT (2 Jan 2027) — admin assistant: daily limit and token counts.
-- Additive only. NOT APPLIED: to be applied when Roland switches the assistant on (docs/admin-assistant.md).
-- Never holds a question, an answer, a client or a project: a time and two numbers.
create table if not exists private.assistant_usage (
  id uuid primary key default gen_random_uuid(),
  asked_at timestamptz not null default now(),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0)
);
create index if not exists assistant_usage_asked on private.assistant_usage (asked_at);
alter table private.assistant_usage enable row level security;
revoke all on private.assistant_usage from public, anon, authenticated;

-- Counts one question for today (Paris time) and returns its id, or null once the limit is reached.
create or replace function public.assistant_claim(p_limit integer) returns uuid
language plpgsql volatile security definer set search_path to '' as $f$
declare v uuid;
begin
  if not coalesce(public.is_owner(), false) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_limit is null or p_limit < 1 or p_limit > 200 then raise exception 'invalid limit'; end if;
  perform pg_advisory_xact_lock(hashtext('dzoft_assistant_claim'));
  delete from private.assistant_usage where asked_at < now() - interval '24 months';
  if (select count(*) from private.assistant_usage
      where asked_at >= (date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')) >= p_limit then return null; end if;
  insert into private.assistant_usage default values returning id into v;
  return v;
end $f$;

create or replace function public.assistant_record(p_id uuid, p_input integer, p_output integer) returns void
language plpgsql volatile security definer set search_path to '' as $f$
begin
  if not coalesce(public.is_owner(), false) then raise exception 'forbidden' using errcode = '42501'; end if;
  update private.assistant_usage set input_tokens = greatest(coalesce(p_input, 0), 0), output_tokens = greatest(coalesce(p_output, 0), 0) where id = p_id;
end $f$;

revoke all on function public.assistant_claim(integer) from public, anon;
revoke all on function public.assistant_record(uuid, integer, integer) from public, anon;
grant execute on function public.assistant_claim(integer) to authenticated;
grant execute on function public.assistant_record(uuid, integer, integer) to authenticated;

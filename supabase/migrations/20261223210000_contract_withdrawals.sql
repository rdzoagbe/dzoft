-- Online withdrawal function (23 Dec 2026): Code de la consommation, articles L221-21 and D221-5 (in force since 19 June 2026).
-- The client declares the withdrawal from a contract signed online (a quote or an extra), confirms it, and receives an
-- acknowledgement by e-mail at the address they give, with the content of the declaration and its date and time.
-- Nothing else changes: the quote, its invoices and payments are never written here. The owner decides what follows.
create table if not exists public.contract_withdrawals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients(id) on delete set null,
  quote_id uuid references public.quotes(id) on delete set null,
  change_id uuid references public.dzoft_change_requests(id) on delete set null,
  contract_ref text not null check (char_length(contract_ref) between 1 and 80),
  signed_at timestamptz not null,
  early_start boolean not null default false,
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  declared_at timestamptz not null default now(),
  handled_at timestamptz
);
create unique index if not exists contract_withdrawals_quote_uidx on public.contract_withdrawals (quote_id) where change_id is null and quote_id is not null;
create unique index if not exists contract_withdrawals_change_uidx on public.contract_withdrawals (change_id) where change_id is not null;
create index if not exists contract_withdrawals_client_idx on public.contract_withdrawals (client_id);
alter table public.contract_withdrawals enable row level security;
drop policy if exists "owner reads withdrawals" on public.contract_withdrawals;
create policy "owner reads withdrawals" on public.contract_withdrawals for select to authenticated using ((select public.is_owner()));
drop policy if exists "owner marks withdrawals handled" on public.contract_withdrawals;
create policy "owner marks withdrawals handled" on public.contract_withdrawals for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
revoke all on public.contract_withdrawals from public, anon, authenticated;
grant select, update (handled_at) on public.contract_withdrawals to authenticated;
grant select on public.contract_withdrawals to service_role;

-- French public holidays (Code du travail, L3133-1).
create or replace function private.is_french_holiday(d date)
returns boolean language plpgsql immutable set search_path to '' as $$
declare y int := extract(year from d)::int; a int := y % 19; b int := y / 100; c int := y % 100; h int; l int; m int; n int; easter date;
begin
  if to_char(d, 'MM-DD') in ('01-01','05-01','05-08','07-14','08-15','11-01','11-11','12-25') then return true; end if;
  h := (19 * a + b - b / 4 - (b - (b + 8) / 25 + 1) / 3 + 15) % 30;
  l := (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7;
  m := (a + 11 * h + 22 * l) / 451;
  n := h + l - 7 * m + 114;
  easter := make_date(y, n / 31, n % 31 + 1);
  return d in (easter + 1, easter + 39, easter + 50);
end $$;
-- Last day to withdraw (article L221-19): 14 days, the day of signature not counted; moved to the next working day
-- when it falls on a Saturday, a Sunday or a public holiday. Paris time.
create or replace function private.withdrawal_last_day(p_signed timestamptz)
returns date language plpgsql stable set search_path to '' as $$
declare d date := (p_signed at time zone 'Europe/Paris')::date + 14;
begin
  while extract(isodow from d) >= 6 or private.is_french_holiday(d) loop d := d + 1; end loop;
  return d;
end $$;

create or replace function private.client_contracts(p_client uuid)
returns table (quote_id uuid, change_id uuid, ref text, title text, signed_at timestamptz, early_start boolean, last_day date)
language sql stable security definer set search_path to '' as $$
  select q.id, null::uuid, coalesce(nullif(btrim(q.numero), ''), 'devis'), null::text, q.accepted_at,
         coalesce(q.accepted_early_start, false), private.withdrawal_last_day(q.accepted_at)
    from public.quotes q
   where q.client_id = p_client and q.shared and q.deleted_at is null and q.accepted_at is not null
  union all
  select c.quote_id, c.id, coalesce(nullif(btrim(c.proposal_number), ''), q.numero || ' (supplément)'), c.title, c.decided_at,
         false, private.withdrawal_last_day(c.decided_at)
    from public.dzoft_change_requests c join public.quotes q on q.id = c.quote_id
   where c.client_id = p_client and q.client_id = p_client and q.shared and q.deleted_at is null
     and c.status in ('approved', 'in_progress', 'completed') and c.decided_at is not null
$$;

-- What the client sees: the contracts still within the period, and those already withdrawn from.
create or replace function public.client_withdrawals(p_client uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'quote_id', k.quote_id, 'change_id', k.change_id, 'ref', k.ref, 'title', k.title, 'signed_at', k.signed_at,
      'early_start', k.early_start, 'last_day', k.last_day,
      'declared', case when w.id is null then null else jsonb_build_object('name', w.name, 'email', w.email, 'at', w.declared_at) end)
    order by k.signed_at desc), '[]'::jsonb)
  from private.client_contracts(p_client) k
  left join public.contract_withdrawals w
    on w.quote_id = k.quote_id and w.change_id is not distinct from k.change_id
  where w.id is not null or (now() at time zone 'Europe/Paris')::date <= k.last_day
$$;

create or replace function public.client_withdraw(p_client uuid, p_quote uuid, p_change uuid, p_name text, p_email text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare k record; w public.contract_withdrawals; v_event uuid;
begin
  p_name := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  p_email := btrim(coalesce(p_email, ''));
  if char_length(p_name) < 2 or char_length(p_name) > 120 then raise exception 'nom invalide'; end if;
  if char_length(p_email) > 254 or p_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'e-mail invalide'; end if;
  -- One declaration per contract, even with two clicks at once.
  perform 1 from public.quotes where id = p_quote and client_id = p_client for update;
  select * into k from private.client_contracts(p_client) c where c.quote_id = p_quote and c.change_id is not distinct from p_change;
  if not found then raise exception 'contrat introuvable'; end if;
  select * into w from public.contract_withdrawals x where x.quote_id = p_quote and x.change_id is not distinct from p_change;
  if found then return jsonb_build_object('ok', true, 'already', true, 'at', w.declared_at, 'email', w.email); end if;
  if (now() at time zone 'Europe/Paris')::date > k.last_day then raise exception 'délai de rétractation terminé'; end if;
  insert into public.contract_withdrawals (client_id, quote_id, change_id, contract_ref, signed_at, early_start, name, email)
    values (p_client, p_quote, p_change, k.ref, k.signed_at, k.early_start, p_name, p_email) returning * into w;
  v_event := private.queue_project_event('withdrawal:' || w.id::text, 'contract_withdrawn',
    left('Rétractation · ' || k.ref || ' · ' || p_name || ' · ' || to_char(w.declared_at at time zone 'Europe/Paris', 'DD/MM/YYYY à HH24:MI'), 300),
    p_client, p_quote, null, null, null, true, true, false);
  -- The acknowledgement goes to the address given in the declaration.
  update public.email_outbox set recipient = p_email, status = 'queued', last_error = null, next_attempt_at = now()
   where event_id = v_event and recipient_role = 'client';
  return jsonb_build_object('ok', true, 'at', w.declared_at, 'email', w.email);
end $$;
revoke all on function private.is_french_holiday(date), private.withdrawal_last_day(timestamptz), private.client_contracts(uuid),
  public.client_withdrawals(uuid), public.client_withdraw(uuid, uuid, uuid, text, text) from public, anon, authenticated;

create or replace function public.my_withdrawals()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin return public.client_withdrawals(public.my_client()); end $$;
create or replace function public.my_withdraw(p_quote uuid, p_change uuid, p_name text, p_email text)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin return public.client_withdraw(public.my_client(), p_quote, p_change, p_name, p_email); end $$;
create or replace function public.portal_withdrawals(p_token uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare cid uuid;
begin
  select id into cid from public.clients where portal_token = p_token and user_id is null;
  if cid is null then raise exception 'lien invalide'; end if;
  return public.client_withdrawals(cid);
end $$;
create or replace function public.portal_withdraw(p_token uuid, p_quote uuid, p_change uuid, p_name text, p_email text)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare cid uuid;
begin
  select id into cid from public.clients where portal_token = p_token and user_id is null;
  if cid is null then raise exception 'lien invalide'; end if;
  return public.client_withdraw(cid, p_quote, p_change, p_name, p_email);
end $$;
revoke all on function public.my_withdrawals(), public.my_withdraw(uuid, uuid, text, text),
  public.portal_withdrawals(uuid), public.portal_withdraw(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.my_withdrawals(), public.my_withdraw(uuid, uuid, text, text) to authenticated;
grant execute on function public.portal_withdrawals(uuid), public.portal_withdraw(uuid, uuid, uuid, text, text) to anon, authenticated;

alter table public.project_events drop constraint if exists project_events_event_type_check;
alter table public.project_events add constraint project_events_event_type_check check (event_type = any (array[
  'quote_published', 'quote_accepted', 'client_message', 'owner_message', 'step_validation_requested', 'step_progress',
  'client_step_validated', 'invoice_shared', 'client_file_uploaded', 'review_submitted', 'payment_reported', 'progress_digest',
  'payment_received', 'payment_reopened', 'change_proposed', 'change_signed', 'change_requested', 'change_declined',
  'change_withdrawn', 'feature_validation_requested', 'client_feature_validated', 'contract_withdrawn']));

-- Phone notification to the owner.
create or replace function private.owner_push_on_event()
returns trigger language plpgsql security definer set search_path to '' as $$
declare who text; t text; b text;
begin
  who := private.owner_push_name(new.client_id);
  case new.event_type
    when 'quote_accepted' then t := 'Devis signé'; b := who || ' a signé le devis.';
    when 'client_step_validated' then t := 'Étape validée'; b := who || ' a validé une étape.';
    when 'client_feature_validated' then t := 'Fonction validée'; b := who || ' a validé une fonction.';
    when 'payment_reported' then t := 'Paiement annoncé'; b := who || ' annonce un paiement, à vérifier sur le compte.';
    when 'change_signed' then t := 'Supplément signé'; b := who || ' a signé un supplément.';
    when 'change_requested' then t := 'Nouvelle demande'; b := who || ' demande une modification.';
    when 'change_declined' then t := 'Supplément refusé'; b := who || ' a refusé un supplément.';
    when 'client_file_uploaded' then t := 'Fichier reçu'; b := who || ' a envoyé un fichier.';
    when 'contract_withdrawn' then t := 'Rétractation reçue'; b := who || ' renonce à un contrat. Remboursement sous 14 jours.';
    when 'review_submitted' then t := 'Nouvel avis'; b := who || ' a laissé un avis.';
    else return null; -- the owner's own actions and client messages (handled elsewhere) are not announced
  end case;
  perform private.owner_push_enqueue(new.event_type, t, b,
    case when new.quote_id is null then 'index.html' else 'suivi.html?q=' || new.quote_id::text end,
    new.event_type || '-' || coalesce(new.quote_id::text, new.id::text));
  return null;
end $$;

-- The declarations are part of the encrypted backup.
create or replace function public.owner_backup_export()
 returns jsonb language plpgsql stable security definer set search_path to '' as $f$
declare b jsonb;
begin
  if auth.uid() is null or not public.is_owner() then raise exception 'Owner access required'; end if;
  with t as (select jsonb_build_object(
    'leads',                        (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.leads x),
    'clients',                      (select coalesce(jsonb_agg(to_jsonb(x) - 'portal_token'),'[]') from public.clients x),
    'quotes',                       (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.quotes x),
    'messages',                     (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.messages x),
    'reviews',                      (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.reviews x),
    'notifications',                (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.notifications x),
    'project_receipts',             (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.project_receipts x),
    'project_receipt_method_audit', (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.project_receipt_method_audit x),
    'project_payment_statuses',     (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.project_payment_statuses x),
    'project_updates',              (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.project_updates x),
    'project_work_items',           (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.project_work_items x),
    'project_events',               (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.project_events x),
    'email_outbox',                 (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.email_outbox x),
    'dzoft_change_requests',        (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.dzoft_change_requests x),
    'dzoft_change_events',          (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.dzoft_change_events x),
    'dzoft_credit_notes',           (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.dzoft_credit_notes x),
    'contract_withdrawals',         (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.contract_withdrawals x),
    'settings',                     (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from public.settings x),
    -- The invoice register and its counters prove that invoice and credit-note numbers follow on without gaps.
    'invoice_registry',             (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from private.dzoft_issued_invoice_registry x),
    'invoice_sequences',            (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from private.dzoft_invoice_sequences x),
    'credit_note_sequences',        (select coalesce(jsonb_agg(to_jsonb(x)),'[]') from private.dzoft_credit_note_sequences x)
  ) v)
  select jsonb_build_object('format','dzoft-backup','version',1,'exported_at',now(),'tables',t.v,
    'counts',(select jsonb_object_agg(k, jsonb_array_length(t.v->k)) from jsonb_object_keys(t.v) k
              where k not in ('invoice_sequences','credit_note_sequences')))
    into b from t;
  return b;
end $f$;

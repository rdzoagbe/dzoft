-- Feature approval by the client and « client informed » (15 Dec 2026, step 2 of docs/activity-feed-plan.md, Roland's go-ahead).
-- Same pattern as step validation (client_validate / my_validate / portal_validate):
--  - the owner asks for approval of a feature (quotes.feature_progress item gets « askAt »): an event e-mails the client;
--  - the client sees ONLY the features he was asked to approve (never the other internal statuses) and approves them with his
--    name; the feature becomes « Validé par le client » (vby, vat) and an event informs the owner (e-mail + phone notification).
-- A separate trigger on feature_progress only: capture_quote_events (steps, invoices) is not touched.

alter table public.project_events drop constraint if exists project_events_event_type_check;
alter table public.project_events add constraint project_events_event_type_check check (event_type = any (array[
  'quote_published', 'quote_accepted', 'client_message', 'owner_message', 'step_validation_requested', 'step_progress',
  'client_step_validated', 'invoice_shared', 'client_file_uploaded', 'review_submitted', 'payment_reported', 'progress_digest',
  'payment_received', 'payment_reopened', 'change_proposed', 'change_signed', 'change_requested', 'change_declined',
  'change_withdrawn', 'feature_validation_requested', 'client_feature_validated']));

create or replace function private.capture_feature_events()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare f jsonb; old_f jsonb; v_id text; v_title text;
begin
  if new.client_id is null or new.deleted_at is not null or new.accepted_at is null then return new; end if;
  for f in select value from jsonb_array_elements(coalesce(new.feature_progress -> 'items', '[]'::jsonb)) loop
    v_id := left(coalesce(f ->> 'id', ''), 40);
    if v_id = '' then continue; end if;
    select value into old_f from jsonb_array_elements(coalesce(old.feature_progress -> 'items', '[]'::jsonb))
      where value ->> 'id' = v_id limit 1;
    v_title := left(coalesce(nullif(btrim(f ->> 't'), ''), 'Fonction'), 120);
    if nullif(f ->> 'askAt', '') is not null and f ->> 'askAt' is distinct from old_f ->> 'askAt' then
      perform private.queue_project_event('feature:' || new.id::text || ':' || v_id || ':ask:' || (f ->> 'askAt'),
        'feature_validation_requested', 'Validation demandée au client · ' || v_title,
        new.client_id, new.id, null, null, null, true, true, false);
    end if;
    if nullif(f ->> 'vby', '') is not null and f ->> 'vby' is distinct from old_f ->> 'vby' then
      perform private.queue_project_event('feature:' || new.id::text || ':' || v_id || ':validated:' || coalesce(nullif(f ->> 'vat', ''), now()::text),
        'client_feature_validated', 'Fonction validée par le client · ' || v_title,
        new.client_id, new.id, null, null, null, true, true, false);
    end if;
  end loop;
  return new;
end $function$;
revoke all on function private.capture_feature_events() from public, anon, authenticated;
drop trigger if exists quotes_feature_events on public.quotes;
create trigger quotes_feature_events after update of feature_progress on public.quotes
  for each row execute function private.capture_feature_events();

-- What the client may see: only the features he was asked to approve, with their approval state. Never other statuses.
create or replace function public.client_feature_approvals(p_client uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_object_agg(q.id::text, q.items), '{}'::jsonb) from (
    select q.id, jsonb_agg(jsonb_build_object('id', f ->> 'id', 't', f ->> 't', 'asked_at', f ->> 'askAt',
             'validated', (f ->> 's') = 'validated', 'vat', f ->> 'vat', 'vby', f ->> 'vby') order by f ->> 'askAt') as items
    from public.quotes q, jsonb_array_elements(coalesce(q.feature_progress -> 'items', '[]'::jsonb)) f
    where q.client_id = p_client and q.shared and q.accepted_at is not null and q.deleted_at is null
      and nullif(f ->> 'askAt', '') is not null
    group by q.id) q;
$$;
create or replace function public.client_validate_feature(p_client uuid, p_quote uuid, p_feature text, p_name text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare q public.quotes; v_day text := to_char(now() at time zone 'Europe/Paris', 'YYYY-MM-DD');
begin
  p_name := btrim(coalesce(p_name, ''));
  if char_length(p_name) < 2 or char_length(p_name) > 120 then raise exception 'nom invalide'; end if;
  select * into q from public.quotes where id = p_quote and client_id = p_client and shared and deleted_at is null
    and accepted_at is not null for update;
  if not found then raise exception 'projet introuvable'; end if;
  if not exists (select 1 from jsonb_array_elements(coalesce(q.feature_progress -> 'items', '[]'::jsonb)) f
                 where f ->> 'id' = p_feature and nullif(f ->> 'askAt', '') is not null and f ->> 's' is distinct from 'validated') then
    raise exception 'fonction non disponible';
  end if;
  update public.quotes set feature_progress = jsonb_set(feature_progress, '{items}', (
    select jsonb_agg(case when t.f ->> 'id' = p_feature
      then t.f || jsonb_build_object('s', 'validated', 'd', v_day, 'vby', p_name, 'vat', now(),
        'h', coalesce(t.f -> 'h', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('s', 'validated', 'd', v_day, 'by', 'client')))
      else t.f end order by t.ord)
    from jsonb_array_elements(q.feature_progress -> 'items') with ordinality as t(f, ord)))
  where id = q.id;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.client_feature_approvals(uuid), public.client_validate_feature(uuid, uuid, text, text)
  from public, anon, authenticated;

create or replace function public.my_feature_approvals()
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin return public.client_feature_approvals(public.my_client()); end $$;
create or replace function public.my_validate_feature(p_quote uuid, p_feature text, p_name text)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin return public.client_validate_feature(public.my_client(), p_quote, p_feature, p_name); end $$;
create or replace function public.portal_feature_approvals(p_token uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare cid uuid;
begin
  select id into cid from public.clients where portal_token = p_token and user_id is null;
  if cid is null then raise exception 'lien invalide'; end if;
  return public.client_feature_approvals(cid);
end $$;
create or replace function public.portal_validate_feature(p_token uuid, p_quote uuid, p_feature text, p_name text)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
declare cid uuid;
begin
  select id into cid from public.clients where portal_token = p_token and user_id is null;
  if cid is null then raise exception 'lien invalide'; end if;
  return public.client_validate_feature(cid, p_quote, p_feature, p_name);
end $$;
revoke all on function public.my_feature_approvals(), public.my_validate_feature(uuid, text, text),
  public.portal_feature_approvals(uuid), public.portal_validate_feature(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.my_feature_approvals(), public.my_validate_feature(uuid, text, text) to authenticated;
grant execute on function public.portal_feature_approvals(uuid), public.portal_validate_feature(uuid, uuid, text, text) to anon, authenticated;

-- Phone notification to the owner when a client approves a feature (same as a step).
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
    when 'review_submitted' then t := 'Nouvel avis'; b := who || ' a laissé un avis.';
    else return null; -- the owner's own actions and client messages (handled elsewhere) are not announced
  end case;
  perform private.owner_push_enqueue(new.event_type, t, b,
    case when new.quote_id is null then 'index.html' else 'suivi.html?q=' || new.quote_id::text end,
    new.event_type || '-' || coalesce(new.quote_id::text, new.id::text));
  return null;
end $$;

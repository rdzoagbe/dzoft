-- Feature approval by the client (15 Dec 2026). Runs only inside BEGIN/ROLLBACK, with invented records.
begin;
do $test$
declare
  c uuid := gen_random_uuid(); other uuid := gen_random_uuid(); q uuid := gen_random_uuid(); tok uuid := gen_random_uuid();
  r jsonb; ok boolean;
begin
  insert into public.clients (id, nom, email, portal_token) values (c, 'Camille Exemple', 'camille@example.invalid', tok);
  insert into public.clients (id, nom, email) values (other, 'Autre Client', 'autre@example.invalid');
  insert into public.quotes (id, client_id, numero, shared, accepted_at, feature_progress) values (q, c, 'D-TEST-FA', true, now(),
    '{"items":[{"id":"f1","t":"Comptes utilisateurs","s":"tested"},{"id":"f2","t":"Paiement en ligne","s":"working"}]}');

  -- Nothing is visible to the client before the owner asks.
  if public.portal_feature_approvals(tok) <> '{}'::jsonb then raise exception 'UNSAFE: features visible before any request'; end if;

  -- The owner asks for f1: one event e-mails the client.
  update public.quotes set feature_progress = jsonb_set(feature_progress, '{items,0,askAt}', to_jsonb(now()::text)) where id = q;
  if not exists (select 1 from public.project_events where quote_id = q and event_type = 'feature_validation_requested'
                 and summary = 'Validation demandée au client · Comptes utilisateurs') then
    raise exception 'Approval request not recorded';
  end if;

  -- The client sees f1 only (not f2, not its internal status).
  r := public.portal_feature_approvals(tok);
  if jsonb_array_length(r -> q::text) <> 1 or r -> q::text -> 0 ->> 'id' <> 'f1' or (r -> q::text -> 0 ? 's') then
    raise exception 'UNSAFE: client sees more than the asked feature';
  end if;

  -- f2 (not asked) cannot be approved; another client cannot approve f1.
  ok := false; begin perform public.portal_validate_feature(tok, q, 'f2', 'Camille Exemple');
  exception when others then ok := sqlerrm like '%fonction non disponible%'; end;
  if not ok then raise exception 'UNSAFE: unasked feature approved'; end if;
  ok := false; begin perform public.client_validate_feature(other, q, 'f1', 'Autre Client');
  exception when others then ok := sqlerrm like '%projet introuvable%'; end;
  if not ok then raise exception 'UNSAFE: another client approved'; end if;

  -- The client approves f1 with his name: status, name, date, history, event, owner notification.
  perform public.portal_validate_feature(tok, q, 'f1', 'Camille Exemple');
  if not exists (select 1 from public.quotes, jsonb_array_elements(feature_progress -> 'items') f where id = q
                 and f ->> 'id' = 'f1' and f ->> 's' = 'validated' and f ->> 'vby' = 'Camille Exemple'
                 and (f -> 'h' -> -1 ->> 'by') = 'client') then
    raise exception 'Approval not saved';
  end if;
  if not exists (select 1 from public.project_events where quote_id = q and event_type = 'client_feature_validated') then
    raise exception 'Approval event missing';
  end if;
  if not exists (select 1 from private.owner_push_queue where kind = 'client_feature_validated' and body = 'Camille a validé une fonction.') then
    raise exception 'Owner notification missing';
  end if;
  -- A second approval is refused.
  ok := false; begin perform public.portal_validate_feature(tok, q, 'f1', 'Camille Exemple');
  exception when others then ok := sqlerrm like '%fonction non disponible%'; end;
  if not ok then raise exception 'Approved twice';
  end if;

  -- Rights: client functions as for steps; internal ones closed.
  if has_function_privilege('anon', 'public.client_validate_feature(uuid,uuid,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.client_feature_approvals(uuid)', 'execute')
     or has_function_privilege('anon', 'public.my_validate_feature(uuid,text,text)', 'execute')
     or not has_function_privilege('anon', 'public.portal_validate_feature(uuid,uuid,text,text)', 'execute')
     or not has_function_privilege('authenticated', 'public.my_feature_approvals()', 'execute') then
    raise exception 'UNSAFE: wrong rights';
  end if;
end
$test$;
rollback;

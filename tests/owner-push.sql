-- Owner notifications (15 Dec 2026). Runs only inside BEGIN/ROLLBACK, with invented records.
begin;
do $test$
declare
  c uuid := gen_random_uuid(); q uuid := gen_random_uuid(); n int; before_net bigint;
begin
  select count(*) into before_net from net.http_request_queue;
  insert into public.clients (id, nom, email) values (c, 'Camille Exemple', 'camille@example.invalid');
  insert into public.quotes (id, client_id, numero, accepted_at) values (q, c, 'D-TEST-PUSH', now());

  -- A client message is announced with the first name only, never the text.
  insert into public.messages (client_id, quote_id, author, body) values (c, q, 'client', 'Texte privé du message');
  select count(*) into n from private.owner_push_queue where kind = 'client_message' and body = 'Camille vous a écrit.'
    and url = 'index.html#/messages/' || c::text and sent_at is null;
  if n <> 1 then raise exception 'Client message not queued as expected'; end if;
  if exists (select 1 from private.owner_push_queue where body like '%Texte privé%' or title like '%Texte privé%') then
    raise exception 'UNSAFE: message text in a notification';
  end if;
  -- The owner's own message is not announced.
  insert into public.messages (client_id, quote_id, author, body) values (c, q, 'moi', 'Réponse');
  if (select count(*) from private.owner_push_queue where kind = 'client_message' and url like '%' || c::text) <> 1 then
    raise exception 'Owner message announced';
  end if;

  -- Client actions are announced; the owner's own actions are not.
  insert into public.project_events (event_key, event_type, summary, client_id, quote_id) values
    ('test-push-1', 'quote_accepted', 'x', c, q), ('test-push-2', 'payment_reported', 'x', c, q),
    ('test-push-3', 'change_signed', 'x', c, q), ('test-push-4', 'quote_published', 'x', c, q),
    ('test-push-5', 'payment_received', 'x', c, q);
  if not exists (select 1 from private.owner_push_queue where kind = 'quote_accepted' and body = 'Camille a signé le devis.' and url = 'suivi.html?q=' || q::text) then
    raise exception 'Signed quote not announced';
  end if;
  if not exists (select 1 from private.owner_push_queue where kind = 'payment_reported' and body like 'Camille annonce un paiement%') then
    raise exception 'Reported payment not announced';
  end if;
  if exists (select 1 from private.owner_push_queue where kind in ('quote_published', 'payment_received')) then
    raise exception 'Owner action announced';
  end if;

  -- A new quote request from the site.
  insert into public.leads (prenom, projet, contact, message) values ('Jean Test', 'Site vitrine', 'jean@example.invalid', 'x');
  if not exists (select 1 from private.owner_push_queue where kind = 'lead' and body = 'Jean a envoyé une demande.') then
    raise exception 'New request not announced';
  end if;

  -- With no device registered, nothing is sent out (only queued).
  if not exists (select 1 from private.owner_push_subscriptions) and (select count(*) from net.http_request_queue) <> before_net then
    raise exception 'A request left with no device registered';
  end if;

  -- Nobody but the function (service role) can read or change any of it.
  if has_function_privilege('anon', 'public.owner_push_state()', 'execute')
     or has_function_privilege('authenticated', 'public.owner_push_state()', 'execute')
     or has_function_privilege('authenticated', 'public.owner_push_device(text,text,text,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.owner_push_save_keys(text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.owner_push_done(bigint[],bigint[],text[],text[])', 'execute')
     or has_function_privilege('anon', 'public.verify_owner_push_token(text)', 'execute')
     or has_table_privilege('authenticated', 'private.owner_push_keys', 'select')
     or has_table_privilege('anon', 'private.owner_push_subscriptions', 'select') then
    raise exception 'UNSAFE: push data reachable from the API';
  end if;
  if public.verify_owner_push_token('wrong') or public.verify_owner_push_token(repeat('0', 64)) then
    raise exception 'UNSAFE: wrong token accepted';
  end if;
  -- Only admin pages can be opened from a notification.
  begin
    insert into private.owner_push_queue (kind, title, body, url) values ('x', 'x', 'x', 'https://example.com');
    raise exception 'UNSAFE: outside address accepted';
  exception when check_violation then null; end;
end
$test$;
rollback;

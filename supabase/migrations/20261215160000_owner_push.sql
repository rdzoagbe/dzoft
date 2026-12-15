-- Notifications on the owner's phone and computer (15 Dec 2026, Roland's request: « add notification »; lock screen shows the
-- client's first name, his choice). Web Push to the installed admin app, through the Edge function `owner-push`.
-- Everything lives in the private schema, out of reach of the API: the key pair (created once by the function, never in Git),
-- the owner's devices and the notifications waiting to be sent. The client side is unchanged and sees nothing of this.

create table if not exists private.owner_push_keys (
  singleton boolean primary key default true check (singleton),
  public_key text not null check (length(public_key) between 40 and 200),
  private_key text not null check (length(private_key) between 20 and 200),
  created_at timestamptz not null default now()
);
create table if not exists private.owner_push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) between 20 and 200),
  auth text not null check (length(auth) between 8 and 100),
  device text check (device is null or length(device) <= 80),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create table if not exists private.owner_push_queue (
  id bigint generated always as identity primary key,
  kind text not null check (length(kind) <= 40),
  title text not null check (length(title) <= 80),
  body text not null check (length(body) <= 160),
  url text not null check (url ~ '^(index|suivi)\.html' and length(url) <= 200),
  tag text check (tag is null or length(tag) <= 80),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  tries int not null default 0
);
create index if not exists owner_push_queue_pending on private.owner_push_queue (created_at) where sent_at is null;
revoke all on private.owner_push_keys, private.owner_push_subscriptions, private.owner_push_queue from public, anon, authenticated;

-- Secret shared by the database and the function (same pattern as the e-mail worker), created once.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'dzoft_owner_push_token') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'dzoft_owner_push_token',
      'Authentication for the DZOFT owner push notifications');
  end if;
end $$;

create or replace function private.verify_owner_push_token(p_token text)
returns boolean language sql stable security definer set search_path to '' as $$
  select p_token is not null and length(p_token) = 64
   and coalesce(p_token = (select decrypted_secret from vault.decrypted_secrets where name = 'dzoft_owner_push_token' limit 1), false);
$$;
revoke all on function private.verify_owner_push_token(text) from public, anon, authenticated;
create or replace function public.verify_owner_push_token(p_token text)
returns boolean language sql security definer set search_path to '' as $$ select private.verify_owner_push_token(p_token); $$;
revoke all on function public.verify_owner_push_token(text) from public, anon, authenticated;
grant execute on function public.verify_owner_push_token(text) to service_role;

-- The client's first name, for the notification (Roland's choice). Never the message itself.
create or replace function private.owner_push_name(p_client uuid)
returns text language sql stable security definer set search_path to '' as $$
  select coalesce((select nullif(split_part(btrim(c.nom), ' ', 1), '') from public.clients c where c.id = p_client), 'Un client');
$$;

-- Queues a notification and asks the function to send it now (pg_net, asynchronous: the client's action never waits).
-- A notification that could not leave stays queued; the scheduled job tries again.
create or replace function private.owner_push_enqueue(p_kind text, p_title text, p_body text, p_url text, p_tag text)
returns void language plpgsql security definer set search_path to '' as $$
declare token text;
begin
  insert into private.owner_push_queue (kind, title, body, url, tag)
  values (left(p_kind, 40), left(p_title, 80), left(p_body, 160), p_url, left(p_tag, 80));
  if not exists (select 1 from private.owner_push_subscriptions) then return; end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'dzoft_owner_push_token' limit 1;
  if token is null then return; end if;
  perform net.http_post(
    url := 'https://rzghbvmszbjlqkdjzpxc.supabase.co/functions/v1/owner-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-DZOFT-Push-Secret', token),
    body := '{"action":"deliver"}'::jsonb,
    timeout_milliseconds := 15000);
exception when others then
  -- A notification must never block what the client is doing.
  raise warning 'owner push not queued: %', sqlerrm;
end $$;
revoke all on function private.owner_push_enqueue(text, text, text, text, text) from public, anon, authenticated;

create or replace function private.owner_push_on_message()
returns trigger language plpgsql security definer set search_path to '' as $$
declare who text;
begin
  if new.author is distinct from 'client' then return null; end if;
  who := private.owner_push_name(new.client_id);
  perform private.owner_push_enqueue('client_message', 'Nouveau message', who || ' vous a écrit.',
    'index.html#/messages/' || new.client_id::text, 'msg-' || new.client_id::text);
  return null;
end $$;

create or replace function private.owner_push_on_event()
returns trigger language plpgsql security definer set search_path to '' as $$
declare who text; t text; b text;
begin
  who := private.owner_push_name(new.client_id);
  case new.event_type
    when 'quote_accepted' then t := 'Devis signé'; b := who || ' a signé le devis.';
    when 'client_step_validated' then t := 'Étape validée'; b := who || ' a validé une étape.';
    when 'payment_reported' then t := 'Paiement annoncé'; b := who || ' annonce un paiement, à vérifier sur le compte.';
    when 'change_signed' then t := 'Supplément signé'; b := who || ' a signé un supplément.';
    when 'change_requested' then t := 'Nouvelle demande'; b := who || ' demande une modification.';
    when 'change_declined' then t := 'Supplément refusé'; b := who || ' a refusé un supplément.';
    when 'client_file_uploaded' then t := 'Fichier reçu'; b := who || ' a envoyé un fichier.';
    when 'review_submitted' then t := 'Nouvel avis'; b := who || ' a laissé un avis.';
    else return null; -- the owner's own actions and client messages (handled above) are not announced
  end case;
  perform private.owner_push_enqueue(new.event_type, t, b,
    case when new.quote_id is null then 'index.html' else 'suivi.html?q=' || new.quote_id::text end,
    new.event_type || '-' || coalesce(new.quote_id::text, new.id::text));
  return null;
end $$;

create or replace function private.owner_push_on_lead()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if new.deleted_at is not null then return null; end if;
  perform private.owner_push_enqueue('lead', 'Nouvelle demande de devis',
    coalesce(nullif(split_part(btrim(coalesce(new.prenom, '')), ' ', 1), ''), 'Quelqu’un') || ' a envoyé une demande.',
    'index.html', 'lead-' || new.id::text);
  return null;
end $$;
revoke all on function private.owner_push_on_message(), private.owner_push_on_event(), private.owner_push_on_lead(),
  private.owner_push_name(uuid) from public, anon, authenticated;

drop trigger if exists owner_push_after_message on public.messages;
create trigger owner_push_after_message after insert on public.messages
  for each row execute function private.owner_push_on_message();
drop trigger if exists owner_push_after_event on public.project_events;
create trigger owner_push_after_event after insert on public.project_events
  for each row execute function private.owner_push_on_event();
drop trigger if exists owner_push_after_lead on public.leads;
create trigger owner_push_after_lead after insert on public.leads
  for each row execute function private.owner_push_on_lead();

-- For the function only (service role): read the keys and devices, store the key pair once, save a device, mark sent.
create or replace function public.owner_push_state()
returns jsonb language sql security definer set search_path to '' as $$
  select jsonb_build_object(
    'public_key', (select public_key from private.owner_push_keys),
    'private_key', (select private_key from private.owner_push_keys),
    'subscriptions', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)) from private.owner_push_subscriptions), '[]'::jsonb),
    'pending', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'body', body, 'url', url, 'tag', tag) order by id)
       from (select * from private.owner_push_queue where sent_at is null and tries < 5 and created_at > now() - interval '2 days' order by id limit 20) q), '[]'::jsonb));
$$;
create or replace function public.owner_push_save_keys(p_public text, p_private text)
returns text language sql security definer set search_path to '' as $$
  insert into private.owner_push_keys (singleton, public_key, private_key) values (true, p_public, p_private)
  on conflict (singleton) do nothing;
  select public_key from private.owner_push_keys;
$$;
create or replace function public.owner_push_device(p_action text, p_endpoint text, p_p256dh text, p_auth text, p_device text)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if p_action = 'add' then
    insert into private.owner_push_subscriptions (endpoint, p256dh, auth, device) values (p_endpoint, p_p256dh, p_auth, left(p_device, 80))
    on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device;
  elsif p_action = 'remove' then
    delete from private.owner_push_subscriptions where endpoint = p_endpoint;
  else raise exception 'unknown action';
  end if;
  return jsonb_build_object('devices', (select count(*) from private.owner_push_subscriptions));
end $$;
create or replace function public.owner_push_done(p_sent bigint[], p_failed bigint[], p_gone text[], p_ok text[])
returns void language sql security definer set search_path to '' as $$
  update private.owner_push_queue set sent_at = now() where id = any(p_sent);
  update private.owner_push_queue set tries = tries + 1 where id = any(p_failed);
  delete from private.owner_push_subscriptions where endpoint = any(p_gone);
  update private.owner_push_subscriptions set last_ok_at = now() where endpoint = any(p_ok);
  delete from private.owner_push_queue where created_at < now() - interval '30 days';
$$;
revoke all on function public.owner_push_state(), public.owner_push_save_keys(text, text),
  public.owner_push_device(text, text, text, text, text), public.owner_push_done(bigint[], bigint[], text[], text[])
  from public, anon, authenticated;
grant execute on function public.owner_push_state(), public.owner_push_save_keys(text, text),
  public.owner_push_device(text, text, text, text, text), public.owner_push_done(bigint[], bigint[], text[], text[])
  to service_role;

-- Retry what could not leave (phone offline, push service busy): every 10 minutes, only when something waits.
do $$ begin
  if exists (select 1 from cron.job where jobname = 'dzoft_owner_push_retry') then
    perform cron.unschedule('dzoft_owner_push_retry');
  end if;
  perform cron.schedule('dzoft_owner_push_retry', '*/10 * * * *', $cron$
    select net.http_post(
      url := 'https://rzghbvmszbjlqkdjzpxc.supabase.co/functions/v1/owner-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'X-DZOFT-Push-Secret',
        (select decrypted_secret from vault.decrypted_secrets where name = 'dzoft_owner_push_token' limit 1)),
      body := '{"action":"deliver"}'::jsonb, timeout_milliseconds := 15000)
    where exists (select 1 from private.owner_push_queue where sent_at is null and tries < 5 and created_at > now() - interval '2 days')
      and exists (select 1 from private.owner_push_subscriptions);
  $cron$);
end $$;

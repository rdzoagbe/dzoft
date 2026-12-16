-- Client details typed once, filled in everywhere (16 Dec 2026, Roland's request).
-- A separate phone number (WhatsApp) on the client record and on quote requests. Before this, the only place for it
-- was the single « contact » box, which usually holds the e-mail address, so reminder and invoice windows could not
-- fill in the number. Nothing is sent by this migration; the format check only refuses text that is not a number.
alter table public.clients add column if not exists phone text;
alter table public.leads add column if not exists phone text;
alter table public.clients drop constraint if exists clients_phone_format;
alter table public.clients add constraint clients_phone_format
  check (phone is null or phone = '' or (length(phone) <= 40 and phone ~ '^\+?[0-9][0-9 ().-]{5,38}$'));
alter table public.leads drop constraint if exists leads_phone_format;
alter table public.leads add constraint leads_phone_format
  check (phone is null or phone = '' or (length(phone) <= 40 and phone ~ '^\+?[0-9][0-9 ().-]{5,38}$'));

-- Existing records: a « contact » that is only a phone number becomes the phone.
update public.clients set phone = btrim(contact)
 where coalesce(phone, '') = '' and btrim(coalesce(contact, '')) ~ '^\+?[0-9][0-9 ().-]{7,38}$';
-- A phone given on a linked request fills an empty client phone.
update public.clients c set phone = l.phone
  from (select distinct on (client_id) client_id, phone from public.leads
         where client_id is not null and coalesce(phone, '') <> '' order by client_id, created_at desc) l
 where l.client_id = c.id and coalesce(c.phone, '') = '';

-- Client area: the phone shown in « Vos coordonnées » is the client's phone, then the old rule.
create or replace function public.portal_data(p_client uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare c public.clients; has_accepted boolean;
begin
  select * into c from public.clients where id = p_client;
  if not found then return null; end if;
  select exists(select 1 from public.quotes where client_id = c.id and shared and deleted_at is null and accepted_at is not null) into has_accepted;
  return jsonb_build_object(
    'client', jsonb_build_object('nom', c.nom, 'entreprise', c.entreprise, 'phone', coalesce(nullif(btrim(c.phone), ''), case when c.contact ~ '^[+0-9 .()-]{8,}$' then c.contact else '' end)),
    'payment', case when has_accepted then (select payment from public.settings where id = 1) else null end,
    'quotes', coalesce((select jsonb_agg(jsonb_build_object(
        'id', q.id, 'numero', q.numero, 'status', q.status, 'sent_at', q.sent_at, 'created_at', q.created_at,
        'accepted_at', q.accepted_at, 'accepted_name', q.accepted_name, 'accepted_terms', q.accepted_terms,
        'accepted_early_start', q.accepted_early_start, 'accepted_method', q.accepted_method, 'accepted_target', q.accepted_target,
        'data', coalesce(q.accepted_data, q.data) - 'lead', 'total', coalesce(q.accepted_total, q.total),
        'note', q.client_note, 'steps', q.steps, 'docs', q.docs, 'env', q.env,
        'invoices', coalesce((select jsonb_agg(i.value - array['emailAt','attachPdf','fileSize'] order by i.ordinality)
          from jsonb_array_elements(coalesce(q.invoices, '[]'::jsonb)) with ordinality as i(value, ordinality)), '[]'::jsonb),
        'ext_link', q.ext_link,
        'care', case when q.accepted_at is not null then q.care end,
        'review', (select jsonb_build_object('rating', r.rating, 'body', r.body, 'name', r.name, 'activity', r.activity,
                     'consent', r.consent, 'published', r.published, 'at', r.updated_at, 'reply', r.reply)
                   from public.reviews r where r.quote_id = q.id)) order by q.created_at desc)
      from public.quotes q where q.client_id = c.id and q.shared and q.deleted_at is null), '[]'::jsonb),
    'requests', coalesce((select jsonb_agg(jsonb_build_object(
        'id', l.id, 'at', l.created_at, 'projet', l.projet, 'budget', l.budget, 'message', l.message, 'status', l.status) order by l.created_at desc)
      from public.leads l where l.client_id = c.id and l.status <> 'archivée' and l.deleted_at is null), '[]'::jsonb),
    'messages', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'at', m.created_at, 'author', m.author, 'body', m.body, 'quote_id', m.quote_id) order by m.created_at)
      from public.messages m where m.client_id = c.id), '[]'::jsonb));
end
$function$;

-- A client who creates an account gets the phone of their request on the new record.
create or replace function public.my_client()
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare uid uuid := auth.uid(); em text; ok timestamptz; c public.clients; l public.leads;
begin
  if uid is null then raise exception 'non connecté'; end if;
  if public.is_owner() then raise exception 'compte administrateur'; end if;
  select lower(email), email_confirmed_at into em, ok from auth.users where id = uid;
  if ok is null or em is null then raise exception 'adresse non confirmée'; end if;
  select * into c from public.clients where user_id = uid;
  if not found then
    select * into c from public.clients
      where user_id is null and (lower(btrim(email)) = em or lower(btrim(contact)) = em)
      order by created_at limit 1 for update;
    if found then
      update public.clients set user_id = uid, email = case when email = '' then em else email end,
        portal_token = gen_random_uuid() where id = c.id returning * into c;
    else
      select * into l from public.leads where user_id = uid or lower(btrim(email)) = em order by created_at desc limit 1;
      insert into public.clients (nom, entreprise, contact, email, phone, user_id)
        values (coalesce(nullif(btrim(l.prenom), ''), split_part(em, '@', 1)), coalesce(l.activite, ''),
                coalesce(nullif(btrim(l.contact), ''), em), em, nullif(btrim(coalesce(l.phone, '')), ''), uid)
        returning * into c;
    end if;
  end if;
  update public.leads set user_id = uid, client_id = c.id
    where client_id is null and (user_id = uid or lower(btrim(email)) = em);
  if coalesce(c.phone, '') = '' then
    update public.clients set phone = (select nullif(btrim(x.phone), '') from public.leads x
      where x.client_id = c.id and coalesce(x.phone, '') <> '' order by x.created_at desc limit 1)
     where id = c.id and coalesce(phone, '') = '';
  end if;
  return c.id;
end
$function$;

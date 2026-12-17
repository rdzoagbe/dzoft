-- Deliverables (17 Dec 2026, Roland's request): a finished file (e.g. a presentation video) delivered in the client area.
-- quotes.deliverables = [{id, t, inv, preview, final, at}]. The client watches the preview at once; the final file can be
-- downloaded only once the chosen invoice is paid (or at once when no invoice is chosen). Files live under
-- u/livrables/<quote>/ in the private bucket, which no client can read: links are signed by the Edge function
-- deliverable-link after these same checks. Paths are never sent to the client area.
alter table public.quotes add column if not exists deliverables jsonb not null default '[]'::jsonb;
alter table public.quotes drop constraint if exists quotes_deliverables_shape;
alter table public.quotes add constraint quotes_deliverables_shape check (
  jsonb_typeof(deliverables) = 'array' and jsonb_array_length(deliverables) <= 20 and pg_column_size(deliverables) <= 20000
  and not jsonb_path_exists(deliverables, '$[*] ? (!(@.id.type() == "string") || !(@.t.type() == "string"))')
  and not jsonb_path_exists(deliverables, '$[*].preview ? (@.type() == "string" && !(@ starts with "u/livrables/"))')
  and not jsonb_path_exists(deliverables, '$[*].final ? (@.type() == "string" && !(@ starts with "u/livrables/"))'));

-- Paid = marked paid, or confirmed receipts reaching its amount.
create or replace function private.invoice_settled(p_quote uuid, p_invoice text)
 returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((select coalesce((i->>'paid')::boolean, false)
      or coalesce((select sum(r.amount) from public.project_receipts r where r.quote_id = p_quote and r.invoice_id = p_invoice), 0)
         >= nullif(i->>'amt', '')::numeric
    from public.quotes q, jsonb_array_elements(coalesce(q.invoices, '[]'::jsonb)) i
    where q.id = p_quote and i->>'id' = p_invoice limit 1), false)
$$;
revoke all on function private.invoice_settled(uuid, text) from public, anon, authenticated;

-- What the client area may know: title, whether each file exists, whether the download is open, the invoice number.
create or replace function private.client_deliverables(p_quote uuid)
 returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', d->>'id', 't', d->>'t',
      'has_preview', coalesce(d->>'preview', '') <> '', 'has_final', coalesce(d->>'final', '') <> '',
      'unlocked', coalesce(d->>'inv', '') = '' or private.invoice_settled(p_quote, d->>'inv'),
      'invoice', (select i->>'num' from jsonb_array_elements(coalesce(q.invoices, '[]'::jsonb)) i where i->>'id' = d->>'inv' limit 1))
    order by d->>'at'), '[]'::jsonb)
  from public.quotes q, jsonb_array_elements(q.deliverables) d
  where q.id = p_quote and (coalesce(d->>'preview', '') <> '' or coalesce(d->>'final', '') <> '')
$$;
revoke all on function private.client_deliverables(uuid) from public, anon, authenticated;

-- Videos may be stored (MP4), up to 50 MB per file (the bucket allowed 20 MB, documents and images only).
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = (select array_agg(distinct m) from unnest(coalesce(allowed_mime_types, '{}'::text[]) || array['video/mp4']) m)
 where id = 'client-files';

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
        'deliverables', private.client_deliverables(q.id),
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

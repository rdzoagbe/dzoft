-- Deliverables for flyers too (21 Dec 2026, Roland's request): besides MP4 videos, a deliverable can be a PDF or an image
-- (PNG, JPEG). The client area learns the kind of each file (video, image or pdf), never its path, so it shows the
-- preview the right way. The final file still downloads only once the chosen invoice is paid (Edge function
-- deliverable-link). The bucket already accepts these types (documents and images); nothing changes in storage.
create or replace function private.deliverable_kind(p_path text)
 returns text language sql immutable set search_path to '' as $$
  select case when p_path is null or p_path = '' then null
              when lower(p_path) ~ '\.pdf$' then 'pdf'
              when lower(p_path) ~ '\.(png|jpe?g)$' then 'image'
              else 'video' end
$$;
revoke all on function private.deliverable_kind(text) from public, anon, authenticated;

-- Paths keep the private folder and now also end with an accepted extension.
alter table public.quotes drop constraint if exists quotes_deliverables_shape;
alter table public.quotes add constraint quotes_deliverables_shape check (
  jsonb_typeof(deliverables) = 'array' and jsonb_array_length(deliverables) <= 20 and pg_column_size(deliverables) <= 20000
  and not jsonb_path_exists(deliverables, '$[*] ? (!(@.id.type() == "string") || !(@.t.type() == "string"))')
  and not jsonb_path_exists(deliverables, '$[*].preview ? (@.type() == "string" && !(@ starts with "u/livrables/"))')
  and not jsonb_path_exists(deliverables, '$[*].final ? (@.type() == "string" && !(@ starts with "u/livrables/"))')
  and not jsonb_path_exists(deliverables, '$[*].preview ? (@.type() == "string" && !(@ like_regex "\\.(mp4|pdf|png|jpg|jpeg)$" flag "i"))')
  and not jsonb_path_exists(deliverables, '$[*].final ? (@.type() == "string" && !(@ like_regex "\\.(mp4|pdf|png|jpg|jpeg)$" flag "i"))'));

create or replace function private.client_deliverables(p_quote uuid)
 returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', d->>'id', 't', d->>'t',
      'has_preview', coalesce(d->>'preview', '') <> '', 'has_final', coalesce(d->>'final', '') <> '',
      'preview_kind', private.deliverable_kind(d->>'preview'), 'final_kind', private.deliverable_kind(d->>'final'),
      'unlocked', coalesce(d->>'inv', '') = '' or private.invoice_settled(p_quote, d->>'inv'),
      'invoice', (select i->>'num' from jsonb_array_elements(coalesce(q.invoices, '[]'::jsonb)) i where i->>'id' = d->>'inv' limit 1))
    order by d->>'at'), '[]'::jsonb)
  from public.quotes q, jsonb_array_elements(q.deliverables) d
  where q.id = p_quote and (coalesce(d->>'preview', '') <> '' or coalesce(d->>'final', '') <> '')
$$;
revoke all on function private.client_deliverables(uuid) from public, anon, authenticated;

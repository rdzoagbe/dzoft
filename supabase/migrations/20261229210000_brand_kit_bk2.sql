-- Brand Kit BK2 (29 Dec 2026): GitHub import provenance + versioning.
-- ADDITIVE ONLY, applied by Roland AFTER the BK1 migration
-- (20261229190000_brand_kit.sql) and the restore drill (#72). Not applied
-- from code. Before it, the pages keep provenance/version on the device
-- and retry db writes without these columns; nothing crashes.
--
-- brand_assets gains:
--   provenance jsonb  {source:'github', repo, path, sha, date} for imports
--   version    int    per kind+variant, 1 = first version
--   used_in    jsonb  placeholder list, filled by BK3 templates/deliverables
-- ICO favicons become storable (bucket mime + path/mime checks widened).
-- register_brand_asset archives the previous current version of the same
-- kind+variant (supersedes_id points at it): replacing never deletes.

alter table public.brand_assets
  add column if not exists provenance jsonb,
  add column if not exists version integer not null default 1,
  add column if not exists used_in jsonb not null default '[]'::jsonb;

alter table public.brand_assets
  drop constraint if exists brand_assets_provenance_object,
  drop constraint if exists brand_assets_version_positive,
  drop constraint if exists brand_assets_used_in_array;
alter table public.brand_assets
  add constraint brand_assets_provenance_object
    check (provenance is null or (jsonb_typeof(provenance) = 'object'
      and octet_length(provenance::text) <= 2000)),
  add constraint brand_assets_version_positive check (version >= 1),
  add constraint brand_assets_used_in_array
    check (jsonb_typeof(used_in) = 'array' and jsonb_array_length(used_in) <= 100);

-- Widen the BK1 inline checks (auto-named) to allow .ico / image/x-icon.
-- Inline column checks get generated names, so find and drop them by
-- definition instead of guessing a name.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.brand_assets'::regclass and contype = 'c'
       and (pg_get_constraintdef(oid) like '%storage_path%'
         or pg_get_constraintdef(oid) like '%image/svg+xml%')
  loop
    execute format('alter table public.brand_assets drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.brand_assets
  add constraint brand_assets_storage_path_check check (
    storage_path ~ '^u/[0-9a-f-]{36}/brand/[A-Za-z0-9-]+/[A-Za-z0-9-]+\.(png|jpg|webp|svg|ico)$'),
  add constraint brand_assets_mime_check check (
    mime in ('image/png','image/jpeg','image/webp','image/svg+xml','image/x-icon'));

update storage.buckets
   set allowed_mime_types = (select array_agg(distinct m) from unnest(coalesce(allowed_mime_types, '{}'::text[]) || array['image/x-icon']) m)
 where id = 'client-files';

create index if not exists brand_assets_kit_variant_idx
  on public.brand_assets(kit_id, kind, variant, created_at desc);

comment on column public.brand_assets.provenance is
  'BK2: import provenance, e.g. {source:github, repo, path, sha, date}. Null for uploads.';
comment on column public.brand_assets.version is
  'BK2: version per kind+variant; replacing archives the previous row.';
comment on column public.brand_assets.used_in is
  'BK2 placeholder: BK3 records templates/deliverables that used this version.';

-- Client uploads version the same way: archive the previous current
-- kind+variant, link supersedes_id, bump version. Signature unchanged, so
-- the espace page needs no change. All BK1 guards kept verbatim.
create or replace function public.register_brand_asset(
  p_kind text, p_variant text, p_path text, p_mime text, p_bytes bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_client uuid; v_uid uuid := auth.uid(); v_kit uuid; v_id uuid;
        v_prev uuid; v_version integer;
begin
  if v_uid is null or public.is_owner() then raise exception 'not authorized'; end if;
  v_client := public.my_client();
  if v_client is null then raise exception 'not authorized'; end if;
  if p_path is null or p_path !~ ('^u/' || v_uid::text || '/brand/[A-Za-z0-9-]+/[A-Za-z0-9-]+\.(png|jpg|webp|svg|ico)$')
    then raise exception 'invalid brand asset path'; end if;
  if not exists (select 1 from storage.objects o
      where o.bucket_id = 'client-files' and o.name = p_path)
    then raise exception 'uploaded file not found'; end if;
  if (select count(*) from public.brand_assets a
        join public.brand_kits k on k.id = a.kit_id
        where k.client_id = v_client and a.created_at > now() - interval '1 day') >= 50
    then raise exception 'too many brand assets'; end if;
  insert into public.brand_kits (client_id) values (v_client)
    on conflict (client_id) do nothing;
  select id into v_kit from public.brand_kits where client_id = v_client;
  -- Idempotent re-registration (espace save replays cached uploads, and
  -- my_brand_kit only lists unarchived assets): an already-registered path
  -- returns its row untouched instead of archiving the current version.
  select a.id into v_id from public.brand_assets a
   where a.kit_id = v_kit and a.storage_path = p_path limit 1;
  if v_id is not null then
    return jsonb_build_object('ok', true, 'id', v_id, 'existing', true);
  end if;
  select a.id, a.version into v_prev, v_version
    from public.brand_assets a
   where a.kit_id = v_kit and a.kind = p_kind
     and a.variant = coalesce(p_variant, 'principal') and a.archived_at is null
   order by a.created_at desc limit 1;
  update public.brand_assets set archived_at = now()
   where kit_id = v_kit and kind = p_kind
     and variant = coalesce(p_variant, 'principal') and archived_at is null;
  insert into public.brand_assets
    (kit_id, kind, variant, storage_path, mime, bytes, source, created_by,
     supersedes_id, version)
  values (v_kit, p_kind, coalesce(p_variant, 'principal'), p_path, p_mime,
          p_bytes, 'client', v_uid, v_prev, coalesce(v_version, 0) + 1)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end
$function$;
revoke all on function public.register_brand_asset(text, text, text, text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.register_brand_asset(text, text, text, text, bigint) to authenticated;

-- Phase 3 / Brand Kit BK1 (29 Dec 2026): client brand kit, ADDITIVE ONLY.
-- NOT applied from code: Roland applies it after the restore drill (#72).
-- Before it, the pages keep the kit on the device (labelled as such) and
-- uploads still land in the private client-files bucket; nothing crashes.
--
-- brand_kits   one row per client: identity / colours / fonts (name only) /
--              socials / texts as validated jsonb. No existing row is touched.
-- brand_assets logo variants and photos: bytes stay in client-files under
--              u/<uid>/brand/<client>/<asset>.<ext> (existing own-or-owner
--              storage rules), this table only records path + provenance.
--              Replacing a logo archives the old row, never deletes bytes.
-- Access: owner full (is_owner()); a signed-in client reads/writes ONLY their
-- own kit through the my_/save_/register_ RPCs below (client resolved from
-- auth.uid() via my_client(), never from a parameter). No anon access.
-- YourLoyalty bridge and GitHub import are BK2/BK3, deliberately absent here.

-- SVG logos: the bucket allowlist must include image/svg+xml, otherwise a
-- validated SVG upload is rejected by storage. Scripted SVGs are refused in
-- the pages before upload; the bucket stays private (own-or-owner reads).
update storage.buckets
   set allowed_mime_types = (select array_agg(distinct m) from unnest(coalesce(allowed_mime_types, '{}'::text[]) || array['image/svg+xml']) m)
 where id = 'client-files';

create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique references public.clients(id) on delete cascade,
  identity jsonb not null default '{}'::jsonb,
  colours jsonb not null default '{}'::jsonb,
  fonts jsonb not null default '[]'::jsonb,
  socials jsonb not null default '{}'::jsonb,
  texts jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint brand_kits_identity_object check (jsonb_typeof(identity) = 'object'),
  constraint brand_kits_colours_object check (jsonb_typeof(colours) = 'object'),
  constraint brand_kits_fonts_array check (jsonb_typeof(fonts) = 'array' and jsonb_array_length(fonts) <= 6),
  constraint brand_kits_socials_object check (jsonb_typeof(socials) = 'object'),
  constraint brand_kits_texts_object check (jsonb_typeof(texts) = 'object'),
  constraint brand_kits_size check (
    octet_length(identity::text) <= 20000 and octet_length(colours::text) <= 2000
    and octet_length(socials::text) <= 4000 and octet_length(texts::text) <= 20000)
);

create table if not exists public.brand_assets (
  id uuid primary key default gen_random_uuid(),
  kit_id uuid not null references public.brand_kits(id) on delete cascade,
  kind text not null check (kind in ('logo','photo','other')),
  variant text not null default 'principal' check (variant in ('principal','mono','blanc','icone','photo','autre')),
  storage_path text not null check (
    storage_path ~ '^u/[0-9a-f-]{36}/brand/[A-Za-z0-9-]+/[A-Za-z0-9-]+\.(png|jpg|webp|svg)$'),
  mime text not null check (mime in ('image/png','image/jpeg','image/webp','image/svg+xml')),
  bytes bigint not null check (bytes > 0 and bytes <= 10485760),
  source text not null default 'owner' check (source in ('owner','client','github','yourloyalty')),
  rights text,
  consent boolean,
  supersedes_id uuid references public.brand_assets(id),
  archived_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists brand_assets_kit_idx on public.brand_assets(kit_id, created_at desc);

alter table public.brand_kits enable row level security;
alter table public.brand_assets enable row level security;

drop policy if exists brand_kits_owner on public.brand_kits;
create policy brand_kits_owner on public.brand_kits
  for all to authenticated
  using (public.is_owner()) with check (public.is_owner());

drop policy if exists brand_assets_owner on public.brand_assets;
create policy brand_assets_owner on public.brand_assets
  for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
-- Clients never touch the tables directly: only the RPCs below, which resolve
-- the client from the session. No client/anon policy = no direct access.

revoke all on public.brand_kits from public, anon;
revoke all on public.brand_assets from public, anon;
grant select, insert, update, delete on public.brand_kits to authenticated;
grant select, insert, update, delete on public.brand_assets to authenticated;

comment on table public.brand_kits is 'BK1: one brand kit per client (identity/colours/fonts-name-only/socials/texts). Owner RLS; client via RPC.';
comment on table public.brand_assets is 'BK1: logo/photo records; bytes in private client-files under u/<uid>/brand/... Archive, never hard-delete by default.';

create or replace function public.my_brand_kit()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_client uuid; v_kit public.brand_kits%rowtype;
begin
  if auth.uid() is null or public.is_owner() then raise exception 'not authorized'; end if;
  v_client := public.my_client();
  if v_client is null then raise exception 'not authorized'; end if;
  select * into v_kit from public.brand_kits where client_id = v_client;
  if not found then return null; end if;
  return jsonb_build_object(
    'kit', jsonb_build_object('identity', v_kit.identity, 'colours', v_kit.colours,
      'fonts', v_kit.fonts, 'socials', v_kit.socials, 'texts', v_kit.texts),
    'assets', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'kind', a.kind, 'variant', a.variant, 'storage_path', a.storage_path,
        'mime', a.mime, 'bytes', a.bytes, 'source', a.source, 'created_at', a.created_at)
        order by a.created_at desc)
      from public.brand_assets a where a.kit_id = v_kit.id and a.archived_at is null), '[]'::jsonb));
end
$function$;
revoke all on function public.my_brand_kit() from public, anon, authenticated, service_role;
grant execute on function public.my_brand_kit() to authenticated;

create or replace function public.save_brand_kit(p_kit jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_client uuid;
begin
  if auth.uid() is null or public.is_owner() then raise exception 'not authorized'; end if;
  v_client := public.my_client();
  if v_client is null then raise exception 'not authorized'; end if;
  if p_kit is null or jsonb_typeof(p_kit) <> 'object' or octet_length(p_kit::text) > 50000
    then raise exception 'invalid brand kit'; end if;
  insert into public.brand_kits (client_id, identity, colours, fonts, socials, texts)
  values (v_client,
    coalesce(p_kit->'identity', '{}'::jsonb), coalesce(p_kit->'colours', '{}'::jsonb),
    coalesce(p_kit->'fonts', '[]'::jsonb), coalesce(p_kit->'socials', '{}'::jsonb),
    coalesce(p_kit->'texts', '{}'::jsonb))
  on conflict (client_id) do update set
    identity = excluded.identity, colours = excluded.colours, fonts = excluded.fonts,
    socials = excluded.socials, texts = excluded.texts, updated_at = now();
  return jsonb_build_object('ok', true);
end
$function$;
revoke all on function public.save_brand_kit(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.save_brand_kit(jsonb) to authenticated;

create or replace function public.register_brand_asset(
  p_kind text, p_variant text, p_path text, p_mime text, p_bytes bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare v_client uuid; v_uid uuid := auth.uid(); v_kit uuid; v_id uuid;
begin
  if v_uid is null or public.is_owner() then raise exception 'not authorized'; end if;
  v_client := public.my_client();
  if v_client is null then raise exception 'not authorized'; end if;
  -- The file must already be in the client's own brand folder: a client can
  -- never register (or point at) another client's or the owner's files.
  if p_path is null or p_path !~ ('^u/' || v_uid::text || '/brand/[A-Za-z0-9-]+/[A-Za-z0-9-]+\.(png|jpg|webp|svg)$')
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
  insert into public.brand_assets (kit_id, kind, variant, storage_path, mime, bytes, source, created_by)
  values (v_kit, p_kind, coalesce(p_variant, 'principal'), p_path, p_mime, p_bytes, 'client', v_uid)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end
$function$;
revoke all on function public.register_brand_asset(text, text, text, text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.register_brand_asset(text, text, text, text, bigint) to authenticated;

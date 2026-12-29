-- Brand Kit BK3 (29 Dec 2026, approved design): template/prompt-to-draft
-- used-in tracking + YourLoyalty bridge proposals. ADDITIVE ONLY.
-- NOT APPLIED by the BK3 PR: apply after the restore drill (#72), together
-- with BK1 20261229190000 and BK2 20261229210000. Every page works without
-- it (used-in lives in the device cache / brand_assets.used_in, bridge
-- proposals are computed in the browser and confirmed by hand).
-- Nothing here writes to YourLoyalty: a bridge proposal is a DZOFT-side
-- record of what the owner confirmed into the kit, never a cross-database
-- sync. The shop side is only ever changed in the shop's own settings.

create table if not exists public.brand_asset_uses (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid references public.brand_assets(id) on delete set null,
  kit_id uuid references public.brand_kits(id) on delete cascade,
  kind text not null default 'template'
    check (kind in ('template','quote','deliverable','loyalty-bridge')),
  template text,
  label text not null default '' check (char_length(label) <= 300),
  kit_version integer,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists brand_asset_uses_asset_idx
  on public.brand_asset_uses (asset_id, created_at desc);
create index if not exists brand_asset_uses_kit_idx
  on public.brand_asset_uses (kit_id, created_at desc);

create table if not exists public.brand_bridge_proposals (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  kit_id uuid references public.brand_kits(id) on delete set null,
  shop_id uuid,
  shop_name text not null default '' check (char_length(shop_name) <= 200),
  fields jsonb not null default '[]'::jsonb
    check (jsonb_typeof(fields) = 'array' and jsonb_array_length(fields) <= 50),
  applied_fields jsonb not null default '[]'::jsonb
    check (jsonb_typeof(applied_fields) = 'array'),
  status text not null default 'proposed'
    check (status in ('proposed','confirmed','declined')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'confirmed' or confirmed_at is not null)
);
create index if not exists brand_bridge_proposals_client_idx
  on public.brand_bridge_proposals (client_id, created_at desc);

alter table public.brand_asset_uses enable row level security;
alter table public.brand_bridge_proposals enable row level security;

-- Owner-only, same gate as the rest of the admin (public.is_owner()).
-- Clients never read bridge proposals or used-in tracking.
drop policy if exists brand_asset_uses_owner_all on public.brand_asset_uses;
create policy brand_asset_uses_owner_all on public.brand_asset_uses
  for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists brand_bridge_proposals_owner_all on public.brand_bridge_proposals;
create policy brand_bridge_proposals_owner_all on public.brand_bridge_proposals
  for all using (public.is_owner()) with check (public.is_owner());

comment on table public.brand_asset_uses is
  'BK3: where a brand asset was used (template/quote/deliverable), with the kit version snapshot.';
comment on table public.brand_bridge_proposals is
  'BK3: YourLoyalty bridge proposals confirmed by hand into the DZOFT kit. Never writes to YourLoyalty.';

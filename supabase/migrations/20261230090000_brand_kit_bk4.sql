-- Brand Kit BK4 (30 Dec 2026): rights/consent enforcement + expiry.
-- ADDITIVE ONLY, held behind the restore drill (#72) with BK1-BK3.
-- Pages work without it: rights live in the device cache, and when BK1
-- alone is applied they are encoded in brand_assets.rights (JSON text)
-- with consent mirrored to the boolean column.
alter table public.brand_assets
  add column if not exists marketing_use boolean,
  add column if not exists rights_expires_at date,
  add column if not exists rights_detail jsonb not null default '{}'::jsonb;

comment on column public.brand_assets.marketing_use is
  'BK4: true = usable in marketing, false = internal only, null = unknown.';
comment on column public.brand_assets.rights_expires_at is
  'BK4: rights/licence expiry date; templates exclude expired assets.';
comment on column public.brand_assets.rights_detail is
  'BK4: {use, consent, expiresAt, note} — owner-managed, client read-only.';
-- No new policies: brand_assets_owner (BK1) already covers owner writes;
-- clients still reach assets only through my_brand_kit() (read).

-- Backfill from the BK1 fallback encoding (JSON in rights + consent boolean)
-- so restrictions saved before this migration survive it.
update public.brand_assets
   set rights_detail = rights::jsonb,
       marketing_use = case rights::jsonb->>'use'
         when 'allowed' then true when 'internal' then false end,
       rights_expires_at = nullif(rights::jsonb->>'expiresAt', '')::date
 where rights_detail = '{}'::jsonb
   and rights ~ '^\s*\{'
   and (rights::jsonb) ? 'use';

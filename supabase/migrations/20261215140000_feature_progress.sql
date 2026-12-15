-- Progress per feature (15 Dec 2026, step 2 of docs/activity-feed-plan.md, Roland's agreement in the conversation of that day).
-- One private field on each project: the list of features (taken from the signed quote lines, then edited by the owner)
-- with their status Prévu → En cours → Construit → Testé → Validé par le client.
-- Owner-only: quotes are readable by the owner alone (RLS), and the client functions (portal_*, my_*) list their fields
-- explicitly and do not include it. The client learns about progress only through a message the owner sends himself.
alter table public.quotes add column if not exists feature_progress jsonb;
alter table public.quotes drop constraint if exists quotes_feature_progress_shape;
alter table public.quotes add constraint quotes_feature_progress_shape check (
  feature_progress is null or (
    jsonb_typeof(feature_progress) = 'object'
    and coalesce(jsonb_typeof(feature_progress->'items'), '') = 'array' -- a missing list must fail, not be « unknown »
    and jsonb_array_length(feature_progress->'items') <= 40
    and octet_length(feature_progress::text) <= 60000
    -- Every feature has a name and one of the five statuses.
    and not jsonb_path_exists(feature_progress,
      '$.items[*] ? (@.type() != "object" || !(@.t.type() == "string") || !(@.s == "planned" || @.s == "working" || @.s == "built" || @.s == "tested" || @.s == "validated"))')
  )
);
comment on column public.quotes.feature_progress is
  'Private to the owner: {items:[{id,t,s,d,h}]}, s in planned|working|built|tested|validated. Never returned to the client.';

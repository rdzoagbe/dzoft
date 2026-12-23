-- Client reviews shown on the site (Code de la consommation, L111-7-2 and D111-10): publication date of each review,
-- date of the experience (project going live, otherwise signature) and later changes. Newest first, five years at most.
create or replace function public.public_reviews()
 returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', r.name, 'activity', r.activity, 'rating', r.rating, 'body', r.body, 'reply', r.reply,
      'at', r.created_at, 'published_at', r.shown_at,
      'edited_at', case when r.updated_at > r.created_at then r.updated_at end,
      'live_on', r.live_on, 'signed_on', (r.accepted_at at time zone 'Europe/Paris')::date)
    order by r.shown_at desc, r.id), '[]'::jsonb)
  from (
    select v.*, coalesce(v.published_at, v.created_at) as shown_at, q.accepted_at,
      (select max(s ->> 'd') from jsonb_array_elements(case when jsonb_typeof(q.steps) = 'array' then q.steps else '[]'::jsonb end) s
        where s ->> 'k' = 'live' and s ->> 'done' = 'true' and s ->> 'd' ~ '^\d{4}-\d{2}-\d{2}$') as live_on
    from public.reviews v join public.quotes q on q.id = v.quote_id
    where v.published and v.consent and coalesce(v.published_at, v.created_at) > now() - interval '5 years'
  ) r
$$;
revoke all on function public.public_reviews() from public;
grant execute on function public.public_reviews() to anon, authenticated, service_role;

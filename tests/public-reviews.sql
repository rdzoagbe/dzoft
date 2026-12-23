-- Everything is rolled back. Invented data only.
begin;
do $test$
declare c1 uuid := gen_random_uuid(); q uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]; r jsonb; base int; i int;
begin
  base := jsonb_array_length(public.public_reviews());
  insert into public.clients (id, nom) values (c1, 'Client Test');
  for i in 1..4 loop
    insert into public.quotes (id, client_id, numero, data, steps, accepted_at) values (q[i], c1, 'D-TEST-R' || i, '{}'::jsonb,
      case when i = 1 then '[{"k":"live","done":true,"d":"2026-12-01"}]'::jsonb else '[{"k":"live","done":true}]'::jsonb end, '2026-11-02 10:00+01');
  end loop;
  insert into public.reviews (client_id, quote_id, rating, body, name, consent, published, published_at, created_at, updated_at) values
    (c1, q[1], 5, 'Avis publié de test', 'Test R1', true, true, now() + interval '2 s', now() - interval '9 days', now() - interval '1 day'),
    (c1, q[2], 2, 'Avis négatif de test', 'Test R2', true, true, now() + interval '1 s', now(), now()),
    (c1, q[3], 4, 'Avis sans accord', 'Test R3', false, true, now(), now(), now()),
    (c1, q[4], 4, 'Avis trop ancien', 'Test R4', true, true, now() - interval '5 years 1 day', now() - interval '6 years', now() - interval '6 years');
  r := public.public_reviews();
  if jsonb_array_length(r) <> base + 2 then raise exception 'only agreed, published, recent reviews: %', r; end if;
  if r -> 0 ->> 'name' <> 'Test R1' or r -> 1 ->> 'name' <> 'Test R2' then raise exception 'order'; end if;
  if r -> 0 ->> 'live_on' <> '2026-12-01' or r -> 0 ->> 'edited_at' is null then raise exception 'dates 1'; end if;
  if r -> 1 ->> 'live_on' is not null or r -> 1 ->> 'signed_on' <> '2026-11-02' or r -> 1 ->> 'edited_at' is not null then raise exception 'dates 2'; end if;
  if r::text ~ '(client_id|quote_id|D-TEST)' then raise exception 'private field returned'; end if;
  raise notice 'PASS public-reviews';
end $test$;
rollback;

-- Private video direction kept with a quote (23 Dec 2026). Runs only inside BEGIN/ROLLBACK, invented data.
begin;
do $test$
declare cid uuid := gen_random_uuid(); q1 uuid := gen_random_uuid(); mark text := 'DIRECTION-PRIVEE-TEST'; f record; seen text; ok boolean := false; n int; before_row jsonb;
begin
  insert into public.clients (id, nom) values (cid, 'Client Test');
  insert into public.quotes (id, numero, client_id, total, shared, data) values (q1, 'D-TEST-DIR', cid, 50, true, '{"f":{},"lines":[]}');
  select count(*) into n from public.email_outbox;
  select to_jsonb(q) - 'video_direction' - 'updated_at' into before_row from public.quotes q where id = q1;
  update public.quotes set video_direction = mark where id = q1;
  if (select to_jsonb(q) - 'video_direction' - 'updated_at' from public.quotes q where id = q1) is distinct from before_row then raise exception 'Something else changed'; end if;
  if (select count(*) from public.email_outbox) <> n then raise exception 'An e-mail was queued'; end if;
  if exists (select 1 from public.project_events where quote_id = q1 and to_jsonb(project_events)::text like '%' || mark || '%') then raise exception 'The direction reached the events'; end if;
  seen := public.portal_data(cid)::text;
  if seen like '%' || mark || '%' or seen like '%video_direction%' then raise exception 'The direction reached the client area'; end if;
  -- No function returns it to a client: none names the column.
  for f in select p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname in ('public','private') and p.prokind = 'f' and p.prosrc like '%video_direction%' loop
    raise exception 'Function % reads the direction', f.proname;
  end loop;
  -- Someone who is not the owner reads no quote at all.
  set local role anon;
  select count(*) into n from public.quotes;
  reset role;
  if n <> 0 then raise exception 'A visitor can read quotes'; end if;
  begin update public.quotes set video_direction = repeat('x', 8001) where id = q1; exception when check_violation then ok := true; end;
  if not ok then raise exception 'Too long a direction was accepted'; end if;
  update public.quotes set video_direction = null where id = q1;
  raise notice 'PASS quote-video-direction';
end $test$;
rollback;

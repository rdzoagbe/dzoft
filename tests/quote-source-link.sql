-- Link between a quote and the project it was prepared from (23 Dec 2026). Runs only inside BEGIN/ROLLBACK, invented data.
begin;
do $test$
declare cid uuid := gen_random_uuid(); src uuid := gen_random_uuid(); new_q uuid := gen_random_uuid(); before_row jsonb; ok boolean := false; seen jsonb;
begin
  insert into public.clients (id, nom) values (cid, 'Client Test');
  insert into public.quotes (id, numero, client_id, total, accepted_total, accepted_at, shared) values (src, 'D-TEST-SRC', cid, 100, 100, now(), true);
  select to_jsonb(q) into before_row from public.quotes q where id = src;
  insert into public.quotes (id, numero, client_id, total, source_quote_id) values (new_q, 'D-TEST-NEW', cid, 50, src);
  if (select to_jsonb(q) from public.quotes q where id = src) is distinct from before_row then raise exception 'The original quote changed'; end if;
  -- A new draft queues no e-mail.
  if exists (select 1 from public.email_outbox where quote_id = new_q) then raise exception 'An e-mail was queued'; end if;
  begin update public.quotes set source_quote_id = id where id = new_q; exception when check_violation then ok := true; end;
  if not ok then raise exception 'A quote was linked to itself'; end if;
  -- The client never sees the link, even once the new quote is shared.
  update public.quotes set shared = true where id = new_q;
  seen := public.portal_data(cid);
  if seen::text like '%source_quote_id%' then raise exception 'The link reached the client area'; end if;
  -- Deleting the original for good only clears the link.
  delete from public.quotes where id = src;
  if (select source_quote_id from public.quotes where id = new_q) is not null then raise exception 'Broken link kept'; end if;
  raise notice 'PASS quote-source-link';
end $test$;
rollback;

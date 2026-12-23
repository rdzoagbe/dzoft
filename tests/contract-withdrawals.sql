-- Online withdrawal (23 Dec 2026). Runs only inside BEGIN/ROLLBACK, invented data.
begin;
do $test$
declare cid uuid := gen_random_uuid(); other uuid := gen_random_uuid(); q1 uuid := gen_random_uuid(); q2 uuid := gen_random_uuid(); ch uuid := gen_random_uuid();
  before_row jsonb; r jsonb; n int; o record; msg text;
begin
  -- Last day: 14 days, day of signature not counted, moved past weekends and public holidays.
  if private.withdrawal_last_day('2026-12-01T10:00:00+01') <> '2026-12-15' then raise exception 'plain'; end if;
  if private.withdrawal_last_day('2026-12-11T10:00:00+01') <> '2026-12-28' then raise exception 'Christmas + weekend'; end if;
  if private.withdrawal_last_day('2027-03-13T10:00:00+01') <> '2027-03-30' then raise exception 'Easter weekend'; end if;
  if private.withdrawal_last_day('2026-12-01T23:30:00Z') <> '2026-12-16' then raise exception 'Paris time'; end if;
  insert into public.clients (id, nom, email) values (cid, 'Client Test', 'client@example.invalid'), (other, 'Autre', 'autre@example.invalid');
  insert into public.quotes (id, numero, client_id, total, shared, accepted_at, accepted_total, status) values
    (q1, 'D-TEST-W1', cid, 100, true, now() - interval '2 days', 100, 'accepté'),
    (q2, 'D-TEST-W2', cid, 100, true, now() - interval '40 days', 100, 'accepté');
  insert into public.dzoft_change_requests (id, quote_id, client_id, title, description, status, proposal_number, extra_price, decision_name, decided_at, sent_at, proposed_scope, proposal_version, proposed_at)
    values (ch, q2, cid, 'Supplément test', 'Description du supplément', 'approved', 'D-TEST-W2-C1', 50, 'Client Test', now(), now(), 'Portée du supplément de test', 1, now());
  delete from public.email_outbox where client_id = cid; delete from public.project_events where client_id = cid;
  r := public.client_withdrawals(cid);
  if jsonb_array_length(r) <> 2 or r::text like '%"D-TEST-W2"%' then raise exception 'wrong contracts: %', r; end if;
  select to_jsonb(q) into before_row from public.quotes q where id = q1;
  -- Refused: another client, too late, bad name or address.
  foreach msg in array array['other','late','name','mail'] loop
    begin
      perform case msg when 'other' then public.client_withdraw(other, q1, null, 'Autre Nom', 'a@example.invalid')
        when 'late' then public.client_withdraw(cid, q2, null, 'Client Test', 'a@example.invalid')
        when 'name' then public.client_withdraw(cid, q1, null, ' ', 'a@example.invalid')
        else public.client_withdraw(cid, q1, null, 'Client Test', 'pas une adresse') end;
      raise exception 'ACCEPTED %', msg;
    exception when raise_exception then if sqlerrm like 'ACCEPTED%' then raise; end if; end;
  end loop;
  r := public.client_withdraw(cid, q1, null, '  Client   Test ', 'accuse@example.invalid');
  if (r ->> 'ok')::boolean is not true then raise exception 'not recorded'; end if;
  if (public.client_withdraw(cid, q1, null, 'Client Test', 'deux@example.invalid') ->> 'already')::boolean is not true then raise exception 'twice'; end if;
  perform public.client_withdraw(cid, q2, ch, 'Client Test', 'accuse@example.invalid');
  if (select count(*) from public.contract_withdrawals where client_id = cid) <> 2 then raise exception 'count'; end if;
  if (select name from public.contract_withdrawals where quote_id = q1 and change_id is null) <> 'Client Test' then raise exception 'name'; end if;
  -- One acknowledgement to the given address and one copy to the owner per declaration.
  select count(*) filter (where recipient_role = 'client' and recipient = 'accuse@example.invalid' and status = 'queued') c, count(*) filter (where recipient_role = 'owner') w
    into o from public.email_outbox where client_id = cid;
  if o.c <> 2 or o.w <> 2 then raise exception 'e-mails: %', o; end if;
  if (select to_jsonb(q) from public.quotes q where id = q1) is distinct from before_row then raise exception 'The quote changed'; end if;
  if (select count(*) from jsonb_array_elements(public.client_withdrawals(cid)) x where x -> 'declared' <> 'null'::jsonb) <> 2 then raise exception 'not shown'; end if;
  -- A visitor can neither read the table nor call the inner functions.
  if has_table_privilege('anon', 'public.contract_withdrawals', 'select') or has_function_privilege('anon', 'public.client_withdraw(uuid,uuid,uuid,text,text)', 'execute')
    or has_table_privilege('authenticated', 'public.contract_withdrawals', 'insert') or has_table_privilege('authenticated', 'public.contract_withdrawals', 'delete') then raise exception 'rights'; end if;
  -- The proof survives the deletion of the quote.
  delete from public.quotes where id = q1;
  if (select count(*) from public.contract_withdrawals where contract_ref = 'D-TEST-W1') <> 1 then raise exception 'proof lost'; end if;
  raise notice 'PASS contract-withdrawals';
end $test$;
rollback;

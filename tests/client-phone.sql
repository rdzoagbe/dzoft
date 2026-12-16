-- Client phone (16 Dec 2026): run inside a transaction, everything is rolled back.
do $$
declare cid uuid; lid uuid; d jsonb; ok boolean;
begin
  -- format check: a number is accepted, text is refused
  insert into public.clients (nom, entreprise, contact, email, phone) values ('Test Phone', '', 'test-phone@example.invalid', 'test-phone@example.invalid', '+33 6 12 34 56 78') returning id into cid;
  begin
    update public.clients set phone = 'call me maybe' where id = cid; ok := false;
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: text accepted as phone'; end if;
  -- the client area shows the client's phone, even when « contact » holds an e-mail
  d := public.portal_data(cid);
  if d->'client'->>'phone' <> '+33 6 12 34 56 78' then raise exception 'FAIL: portal phone %', d->'client'->>'phone'; end if;
  -- a request can carry a phone; anonymous visitors may submit one
  insert into public.leads (prenom, activite, projet, contact, email, phone, status) values ('Test', '', 'Site vitrine', 'x@example.invalid', 'x@example.invalid', '06 12 34 56 78', 'nouvelle') returning id into lid;
  begin
    insert into public.leads (prenom, projet, contact, phone, status) values ('Bad', 'Site vitrine', 'y@example.invalid', '<script>', 'nouvelle'); ok := false;
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: bad lead phone accepted'; end if;
  -- the old rule still works when the phone column is empty
  update public.clients set phone = null, contact = '07 11 22 33 44' where id = cid;
  d := public.portal_data(cid);
  if d->'client'->>'phone' <> '07 11 22 33 44' then raise exception 'FAIL: fallback phone'; end if;
end $$;
select 'PASS' as client_phone;

-- Deliverables (17 Dec 2026): run inside a transaction, everything is rolled back.
do $$
declare cid uuid; qid uuid; d jsonb; ok boolean;
begin
  insert into public.clients (nom, entreprise, contact, email) values ('Test Livrable', '', 'liv@example.invalid', 'liv@example.invalid') returning id into cid;
  insert into public.quotes (numero, client_id, data, total, shared, accepted_at, invoices)
    values ('D-TEST-LIV', cid, '{}'::jsonb, 450, true, now(),
            '[{"id":"inv-v","num":"F-TEST-1","amt":450,"paid":false}]'::jsonb) returning id into qid;
  -- a path outside the private folder is refused
  begin
    update public.quotes set deliverables = '[{"id":"a","t":"Vidéo","final":"u/someone/x.mp4"}]' where id = qid; ok := false;
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: path outside u/livrables accepted'; end if;
  update public.quotes set deliverables = jsonb_build_array(jsonb_build_object('id','v1','t','Vidéo','inv','inv-v',
    'preview','u/livrables/'||qid||'/v1-apercu.mp4','final','u/livrables/'||qid||'/v1.mp4','at',now())) where id = qid;
  d := public.portal_data(cid)->'quotes'->0->'deliverables'->0;
  if d->>'t' <> 'Vidéo' or (d->>'unlocked')::boolean or d->>'invoice' <> 'F-TEST-1' then raise exception 'FAIL: locked state %', d; end if;
  if d::text like '%livrables%' then raise exception 'FAIL: a storage path reached the client area'; end if;
  -- a receipt reaching the amount opens the download
  insert into public.project_receipts (id, quote_id, invoice_id, amount, received_on, method, created_by)
    values (gen_random_uuid(), qid, 'inv-v', 450, current_date, 'transfer', gen_random_uuid());
  d := public.portal_data(cid)->'quotes'->0->'deliverables'->0;
  if not (d->>'unlocked')::boolean then raise exception 'FAIL: paid but still locked'; end if;
end $$;
select 'PASS' as deliverables;

-- Flyers (21 Dec 2026): PDF and images accepted, any other extension refused; the client area learns only the kind.
do $$
declare cid uuid; qid uuid; d jsonb; ok boolean;
begin
  insert into public.clients (nom, entreprise, contact, email) values ('Test Flyer', '', 'fly@example.invalid', 'fly@example.invalid') returning id into cid;
  insert into public.quotes (numero, client_id, data, total, shared, accepted_at, invoices)
    values ('D-TEST-FLY', cid, '{}'::jsonb, 150, true, now(), '[{"id":"inv-f","num":"F-TEST-2","amt":150,"paid":false}]'::jsonb) returning id into qid;
  begin
    update public.quotes set deliverables = jsonb_build_array(jsonb_build_object('id','f0','t','Flyer','final','u/livrables/'||qid||'/f0.exe')) where id = qid; ok := false;
  exception when check_violation then ok := true; end;
  if not ok then raise exception 'FAIL: a file that is not a video, PDF or image was accepted'; end if;
  update public.quotes set deliverables = jsonb_build_array(jsonb_build_object('id','f1','t','Flyer','inv','inv-f',
    'preview','u/livrables/'||qid||'/f1-apercu.png','final','u/livrables/'||qid||'/f1-final.pdf','at',now())) where id = qid;
  d := public.portal_data(cid)->'quotes'->0->'deliverables'->0;
  if d->>'preview_kind' <> 'image' or d->>'final_kind' <> 'pdf' or (d->>'unlocked')::boolean then raise exception 'FAIL: flyer kinds or lock %', d; end if;
  if d::text like '%livrables%' then raise exception 'FAIL: a storage path reached the client area'; end if;
end $$;
select 'PASS' as flyer_deliverables;

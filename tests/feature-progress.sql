-- Progress per feature (15 Dec 2026). Runs only inside BEGIN/ROLLBACK, with an invented project.
begin;
do $test$
declare
  q uuid := gen_random_uuid();
  ok boolean;
begin
  insert into public.quotes (id, numero, accepted_at) values (q, 'D-TEST-FP-1', now());
  -- A well-formed list is saved.
  update public.quotes set feature_progress = '{"items":[{"id":"f1","t":"Comptes utilisateurs","s":"built","d":"2026-12-15","h":[{"s":"working","d":"2026-12-10"}]},{"id":"f2","t":"Paiement","s":"validated","d":"2026-12-15"}]}'::jsonb where id = q;
  -- An unknown status, a missing name, a non-object or too many features are refused.
  begin update public.quotes set feature_progress = '{"items":[{"id":"f1","t":"X","s":"done"}]}' where id = q;
    raise exception 'UNSAFE: unknown status accepted'; exception when check_violation then null; end;
  begin update public.quotes set feature_progress = '{"items":[{"id":"f1","s":"built"}]}' where id = q;
    raise exception 'UNSAFE: feature without a name accepted'; exception when check_violation then null; end;
  begin update public.quotes set feature_progress = '{"items":["x"]}' where id = q;
    raise exception 'UNSAFE: non-object feature accepted'; exception when check_violation then null; end;
  begin update public.quotes set feature_progress = '{"list":[]}' where id = q;
    raise exception 'UNSAFE: object without items accepted'; exception when check_violation then null; end;
  begin update public.quotes set feature_progress = jsonb_build_object('items',
      (select jsonb_agg(jsonb_build_object('id','f'||i,'t','F'||i,'s','planned')) from generate_series(1,41) i)) where id = q;
    raise exception 'UNSAFE: 41 features accepted'; exception when check_violation then null; end;
  -- Clearing is allowed.
  update public.quotes set feature_progress = null where id = q;
  -- Nothing the client can call returns it.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname in ('public','private') and (p.proname like 'portal\_%' or p.proname like 'my\_%' or p.proname like 'client\_%')
               and pg_get_functiondef(p.oid) like '%feature_progress%') then
    raise exception 'A client function mentions feature_progress';
  end if;
  -- The client roles cannot read quotes directly.
  if has_table_privilege('anon','public.quotes','select') and exists (select 1 from pg_policies where schemaname='public' and tablename='quotes' and 'anon' = any(roles)) then
    raise exception 'Anonymous visitors can read quotes';
  end if;
end
$test$;
rollback;

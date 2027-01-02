-- Assistant daily limit (2 Jan 2027). Runs only inside BEGIN/ROLLBACK, after the migration.
begin;
do $test$
declare a uuid; b uuid;
begin
  delete from private.assistant_usage;
  perform set_config('request.jwt.claims', '{"app_metadata":{"dzoft_owner":"false"}}', true);
  begin perform public.assistant_claim(5); raise exception 'ACCEPTED'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', '{"app_metadata":{"dzoft_owner":"true"}}', true);
  a := public.assistant_claim(2); b := public.assistant_claim(2);
  if a is null or b is null or a = b then raise exception 'two questions expected'; end if;
  if public.assistant_claim(2) is not null then raise exception 'limit ignored'; end if;
  update private.assistant_usage set asked_at = now() - interval '2 days' where id = a;
  if public.assistant_claim(2) is null then raise exception 'yesterday still counted'; end if;
  perform public.assistant_record(b, 1200, 300);
  if (select input_tokens from private.assistant_usage where id = b) <> 1200 then raise exception 'tokens'; end if;
  if has_function_privilege('anon', 'public.assistant_claim(integer)', 'execute') or has_table_privilege('authenticated', 'private.assistant_usage', 'select')
    then raise exception 'too open'; end if;
  raise notice 'PASS';
end $test$;
rollback;

-- Needs a project with a GitHub address (quotes.github_repo); the project is read from the database, never written here.
-- Rollback-only verification: no real client notifications or data writes persist.
begin;
do $test$
declare
  q uuid := (select id from public.quotes where github_repo is not null order by id limit 1);
  test_day date := current_date-interval '20 days';
  before_tasks int;before_outbox int;before_updates int;already int;
  result jsonb;
  token text;
begin
  select count(*) into before_tasks from public.project_work_items where quote_id=q;
  -- Real activity may already exist for that day: only what is missing is added.
  select count(*) into already from public.project_work_items where quote_id=q and source_date=test_day and source_group in ('qr','securite');
  select count(*) into before_outbox from public.email_outbox;
  select count(*) into before_updates from public.project_updates;

  select decrypted_secret into token from vault.decrypted_secrets where name='dzoft_project_sync_token';
  if token is null or length(token)<>64 then raise exception 'Cron token missing'; end if;
  if not private.verify_project_sync_token(token) then
    raise exception 'Vault token verification failed';
  end if;
  if private.verify_project_sync_token('wrong') then
    raise exception 'Invalid cron token accepted';
  end if;

  result:=private.background_import_project_groups(q,jsonb_build_array(
    jsonb_build_object('date',test_day::text,'group','qr'),
    jsonb_build_object('date',test_day::text,'group','securite')
  ));
  if (result->>'added')::int<>2-already or result->>'client_notified'<>'false' then
    raise exception 'Background import failed or attempted a client notification';
  end if;
  result:=private.background_import_project_groups(q,jsonb_build_array(
    jsonb_build_object('date',test_day::text,'group','qr'),
    jsonb_build_object('date',test_day::text,'group','securite')
  ));
  if (result->>'added')::int<>0 then raise exception 'Duplicate background groups'; end if;
  if (select count(*) from public.project_work_items where quote_id=q)<>before_tasks+2-already then
    raise exception 'Private task count wrong';
  end if;

  begin
    perform private.background_import_project_groups(q,jsonb_build_array(
      jsonb_build_object('date',test_day::text,'group','qr',
        'author','AI assistant','session','private-link')));
    raise exception 'UNSAFE: raw author/session accepted';
  exception when others then if sqlerrm like 'UNSAFE:%' then raise; end if;
  end;
  begin
    perform private.background_import_project_groups(q,jsonb_build_array(
      jsonb_build_object('date',test_day::text,'group','openai_prompt')));
    raise exception 'UNSAFE: unapproved category accepted';
  exception when others then if sqlerrm like 'UNSAFE:%' then raise; end if;
  end;
  if (select count(*) from public.project_updates)<>before_updates or
     (select count(*) from public.email_outbox)<>before_outbox then
    raise exception 'Automatic sync wrote client updates or emails';
  end if;
  if has_function_privilege('anon','public.background_import_project_groups(uuid,jsonb)','execute')
     or has_function_privilege('authenticated','public.background_import_project_groups(uuid,jsonb)','execute')
     or has_function_privilege('authenticated','public.verify_project_sync_token(text)','execute')
     or has_function_privilege('anon','public.project_sync_overview()','execute') then
    raise exception 'Sync functions exposed beyond the worker and the owner';
  end if;
end
$test$;
rollback;

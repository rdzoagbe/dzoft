-- Project GitHub address (15 Dec 2026). Runs only inside BEGIN/ROLLBACK, with an invented project.
begin;
do $test$
declare
  owner_id uuid := gen_random_uuid();
  with_repo uuid := gen_random_uuid();
  without_repo uuid := gen_random_uuid();
  r jsonb; ok boolean;
begin
  insert into public.quotes (id, numero, accepted_at, github_repo) values (with_repo, 'D-TEST-GH-1', now(), 'example-owner/example-repo');
  insert into public.quotes (id, numero, accepted_at) values (without_repo, 'D-TEST-GH-2', now());

  -- The address must look like « owner/name ».
  begin
    update public.quotes set github_repo = 'https://github.com/a/b' where id = without_repo;
    raise exception 'A full address was accepted';
  exception when check_violation then null; end;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_id, 'role', 'authenticated',
    'app_metadata', jsonb_build_object('dzoft_owner', true))::text, true);

  -- The owner's page imports for a project that has an address…
  r := public.sync_project_github_groups(with_repo, jsonb_build_array(jsonb_build_object('date', current_date::text, 'group', 'qr')));
  if (r->>'added')::int <> 1 or r->>'client_notified' <> 'false' then raise exception 'Import refused for a project with an address'; end if;
  -- …and refuses one without.
  ok := false;
  begin
    perform public.sync_project_github_groups(without_repo, jsonb_build_array(jsonb_build_object('date', current_date::text, 'group', 'qr')));
  exception when others then ok := sqlerrm like '%Unapproved project source%'; end;
  if not ok then raise exception 'Import accepted for a project without an address'; end if;
  -- Raw commit text is still refused.
  ok := false;
  begin
    perform public.sync_project_github_groups(with_repo, jsonb_build_array(jsonb_build_object('date', current_date::text, 'group', 'qr', 'message', 'raw')));
  exception when others then ok := sqlerrm like '%Forbidden GitHub metadata%'; end;
  if not ok then raise exception 'Raw metadata accepted'; end if;

  -- The progress draft follows the address, not a project written in the code.
  r := private.dzoft_refresh_github_progress_draft(without_repo);
  if r->>'configured' <> 'false' then raise exception 'Draft prepared for a project without an address'; end if;
  r := private.dzoft_refresh_github_progress_draft(with_repo);
  if r->>'configured' <> 'true' then raise exception 'No draft for a project with an address'; end if;

  -- The background job lists projects with an address, and imports for them only.
  if not exists (select 1 from jsonb_array_elements(public.background_github_projects()) e
                 where (e->>'quote')::uuid = with_repo and e->>'repo' = 'example-owner/example-repo') then
    raise exception 'Background job does not list the project';
  end if;
  if exists (select 1 from jsonb_array_elements(public.background_github_projects()) e where (e->>'quote')::uuid = without_repo) then
    raise exception 'Background job lists a project without an address';
  end if;
  r := public.background_import_project_groups(with_repo, jsonb_build_array(jsonb_build_object('date', current_date::text, 'group', 'tests')));
  if (r->>'added')::int <> 1 then raise exception 'Background import failed'; end if;

  -- Nothing in the client functions returns the address.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname in ('public','private') and (p.proname like 'portal\_%' or p.proname like 'my\_%' or p.proname like 'client\_%')
               and pg_get_functiondef(p.oid) like '%github_repo%') then
    raise exception 'A client function mentions github_repo';
  end if;
  -- And no function still names one project.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname in ('public','private') and p.prokind = 'f'
               and pg_get_functiondef(p.oid) ~ 'project_work_items' and pg_get_functiondef(p.oid) ~ '''[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}''::uuid'
               and p.proname not in ('background_import_project_groups','import_github_groups')) then
    raise exception 'A GitHub function still names a fixed project';
  end if;
  raise notice 'project-github-repo: PASS';
end
$test$;
rollback;

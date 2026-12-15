-- Project GitHub address (15 Dec 2026, Roland's agreement in the conversation of that day).
-- Each project can name its public GitHub repository (« owner/name »). The private GitHub activity
-- (dated categories only, never commit text, author, code or SHA) is read for every project that has one,
-- instead of one project written into the code. The address is owner-only: clients read projects only
-- through portal_data / my_* functions, which list their fields explicitly and do not include it.
alter table public.quotes add column if not exists github_repo text;
alter table public.quotes drop constraint if exists quotes_github_repo_format;
alter table public.quotes add constraint quotes_github_repo_format
  check (github_repo is null or github_repo ~ '^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9._-]{1,100}$');

-- A project takes part in the GitHub activity only when it is accepted, not deleted and has an address.
create or replace function private.github_project(p_quote uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.quotes q where q.id = p_quote and q.github_repo is not null
                   and q.accepted_at is not null and q.deleted_at is null);
$$;
revoke all on function private.github_project(uuid) from public, anon, authenticated;

create or replace function private.dzoft_refresh_github_insert_trigger()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare target uuid;
begin
 for target in
   select distinct quote_id from new_github_items
   where source_group is not null and private.github_project(quote_id)
 loop
   perform private.dzoft_refresh_github_progress_draft(target);
 end loop;
 return null;
end $function$;

create or replace function private.dzoft_refresh_github_progress_draft(p_quote uuid)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
 q public.quotes;
 result jsonb;
 fingerprint text;
 updates_json jsonb;
 newest date;
 previous_published_hash text;
 previous_batch text;
begin
 if not private.github_project(p_quote) then
    return jsonb_build_object('configured',false,'updates','[]'::jsonb);
 end if;
 select * into q from public.quotes where id=p_quote for update;
 if not found or q.deleted_at is not null or q.accepted_at is null then
    raise exception 'Accepted project required';
 end if;
 select md5(coalesce(string_agg(w.source_date::text||'/'||w.source_group,'|'
   order by w.source_date,w.source_group),'')),
   max(w.source_date)
 into fingerprint,newest
 from public.project_work_items w where w.quote_id=p_quote
   and w.source_group is not null and w.source_date >= (now() at time zone 'Europe/Paris')::date - 13
   and w.source_date <= (now() at time zone 'Europe/Paris')::date + 1;
 if q.progress_auto_draft->>'source_hash' = fingerprint
   and jsonb_typeof(q.progress_auto_draft->'updates')='array' then
   return q.progress_auto_draft;
 end if;
 -- Hardcoded descriptions, not raw commit subjects, AI text, names, code or diffs.
 select coalesce(jsonb_agg(
   jsonb_build_object('category',c.category,'status','working',
      'summary','Activité GitHub récente dans '||c.area||
      ' ; réalisations et tests à vérifier avant de confirmer l’avancement.')
   order by c.last_day desc,c.category),'[]'::jsonb)
 into updates_json
 from (
   select category,min(area) as area,max(source_date) as last_day from (
     select w.source_date,
       case w.source_group
        when 'qr' then 'venue' when 'evenements' then 'venue'
        when 'profils' then 'accounts' when 'securite' then 'safety'
        when 'messagerie' then 'chat' when 'interface' then 'design'
        else 'other' end as category,
       case w.source_group
        when 'qr' then 'les QR codes' when 'evenements' then 'les lieux et événements'
        when 'profils' then 'les comptes et profils' when 'securite' then 'la sécurité'
        when 'messagerie' then 'la messagerie' when 'interface' then 'l’interface'
        when 'administration' then 'l’administration' when 'donnees' then 'les données'
        when 'tests' then 'les correctifs' when 'livraison' then 'les déploiements'
        when 'fonctionnalites' then 'les fonctionnalités'
        else 'la maintenance' end as area
     from public.project_work_items w where w.quote_id=p_quote
       and w.source_group is not null
       and w.source_date >= (now() at time zone 'Europe/Paris')::date - 13
       and w.source_date <= (now() at time zone 'Europe/Paris')::date + 1
   ) mapped
   group by category
   order by max(source_date) desc,category
   limit 6
 ) c;
 previous_published_hash:=q.progress_auto_draft->>'published_hash';
 previous_batch:=q.progress_auto_draft->>'published_batch';
 result:=jsonb_build_object(
   'configured',true,'source','github_private_categories','source_hash',fingerprint,
   'prepared',now(),'last_activity_on',newest,'updates',updates_json,
   'requires_owner_review',true,'client_notified',false,
   'published_hash',previous_published_hash,'published_batch',previous_batch);
 update public.quotes set progress_auto_draft=result where id=p_quote;
 return result;
end $function$;

create or replace function private.save_project_work_item(p_quote uuid, p_id uuid, p_title text, p_status text, p_category text, p_source_date date, p_source_group text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare q public.quotes; item public.project_work_items; clean text:=btrim(coalesce(p_title,''));
begin
 if auth.uid() is null or not public.is_owner() then raise exception 'Owner access required'; end if;
 if length(clean)<3 or length(clean)>160 or p_status is null
  or p_status not in ('todo','working','review','done')
  or p_category is null or p_category not in ('design','accounts','venue','chat','safety','other') then
  raise exception 'Invalid project task';
 end if;
 if (p_source_date is null)<>(p_source_group is null) then
  raise exception 'Invalid GitHub source metadata';
 end if;
 if p_source_group is not null and (
    not private.github_project(p_quote) or
    p_source_group not in ('administration','qr','evenements','profils','securite',
      'messagerie','interface','donnees','tests','livraison','fonctionnalites','other')
 ) then raise exception 'Unapproved GitHub source'; end if;
 select * into q from public.quotes where id=p_quote and deleted_at is null for update;
 if not found or q.accepted_at is null then raise exception 'Accepted project required'; end if;
 if p_id is null then
  insert into public.project_work_items
   (quote_id,title,status,category,source_date,source_group,created_by)
  values(p_quote,clean,p_status,p_category,p_source_date,p_source_group,auth.uid())
  on conflict on constraint project_work_items_unique_source do nothing
  returning * into item;
  if not found then
    select * into item from public.project_work_items
      where quote_id=p_quote and source_date=p_source_date and source_group=p_source_group;
  end if;
 else
  select * into item from public.project_work_items
    where id=p_id and quote_id=p_quote for update;
  if not found then raise exception 'Project task unavailable'; end if;
  if item.published_at is not null then
    raise exception 'Published project task is immutable';
  end if;
  update public.project_work_items
   set title=clean,status=p_status,category=p_category,updated_at=now()
   where id=p_id and quote_id=p_quote returning * into item;
 end if;
 return jsonb_build_object('id',item.id,'title',item.title,
  'status',item.status,'category',item.category,
  'source_date',item.source_date,'source_group',item.source_group,
  'published_at',item.published_at);
end $function$;

-- Shared by the owner's page and the background job: dated, fixed categories only.
create or replace function private.import_github_groups(p_quote uuid, p_items jsonb, p_by uuid)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare
  v jsonb; d_text text; d date; g text; label text; work_category text; created uuid; n int; added int := 0;
begin
  if not private.github_project(p_quote) then raise exception 'Unapproved project source'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Expected categories array'; end if;
  n := jsonb_array_length(p_items);
  if n > 40 then raise exception 'Too many categories per sync'; end if;
  for v in select value from jsonb_array_elements(p_items) loop
    -- Fail closed: objects must contain EXACTLY date and group; no author, raw message, code or session.
    if jsonb_typeof(v) is distinct from 'object'
      or not (v ? 'date') or not (v ? 'group')
      or (select count(*) from jsonb_object_keys(v)) <> 2
      or jsonb_typeof(v->'date') is distinct from 'string'
      or jsonb_typeof(v->'group') is distinct from 'string' then
      raise exception 'Forbidden GitHub metadata';
    end if;
    d_text := v->>'date'; g := v->>'group';
    if d_text !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid activity date'; end if;
    d := d_text::date;
    if d < current_date-interval '21 days' or d > current_date+1 then raise exception 'Activity outside recent window'; end if;
    label := case g
      when 'administration' then 'Administration'
      when 'qr' then 'QR codes et accès aux lieux'
      when 'evenements' then 'Lieux et événements'
      when 'profils' then 'Profils et inscription'
      when 'securite' then 'Sécurité et accès'
      when 'messagerie' then 'Messages et notifications'
      when 'interface' then 'Interface et affichage'
      when 'donnees' then 'Données et configuration'
      when 'tests' then 'Tests et correctifs'
      when 'livraison' then 'Mises en ligne'
      when 'fonctionnalites' then 'Fonctionnalités'
      when 'other' then 'Développement et maintenance'
      else null end;
    if label is null then raise exception 'Unapproved activity category'; end if;
    work_category := case g
      when 'qr' then 'venue' when 'evenements' then 'venue'
      when 'profils' then 'accounts' when 'securite' then 'safety'
      when 'messagerie' then 'chat' when 'interface' then 'design'
      else 'other' end;
    created := null;
    insert into public.project_work_items (quote_id,title,status,category,source_date,source_group,created_by)
    values (p_quote,'GitHub · '||label||' (à vérifier)','review',work_category,d,g,p_by)
    on conflict on constraint project_work_items_unique_source do nothing
    returning id into created;
    if created is not null then added := added + 1; end if;
  end loop;
  return jsonb_build_object('added',added,'checked',n,'visibility','private','status','review','client_notified',false);
end $function$;
revoke all on function private.import_github_groups(uuid, jsonb, uuid) from public, anon, authenticated;

-- Owner's page (same name and arguments as before).
create or replace function private.sync_project_github_groups(p_quote uuid, p_items jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  if auth.uid() is null or not public.is_owner() then raise exception 'Owner access required'; end if;
  return private.import_github_groups(p_quote, p_items, auth.uid());
end $function$;

-- Background job: the projects to read, then one import per project.
create or replace function public.background_github_projects()
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('quote', q.id, 'repo', q.github_repo) order by q.accepted_at), '[]'::jsonb)
  from public.quotes q where q.github_repo is not null and q.accepted_at is not null and q.deleted_at is null;
$$;
revoke all on function public.background_github_projects() from public, anon, authenticated;
grant execute on function public.background_github_projects() to service_role;

create or replace function private.background_import_project_groups(p_quote uuid, p_items jsonb)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare r jsonb;
begin
  r := private.import_github_groups(p_quote, p_items, '00000000-0000-0000-0000-000000000001'::uuid);
  insert into private.project_git_sync_state (singleton,last_success_at,last_inserted,last_checked)
    values (true, now(), (r->>'added')::int, (r->>'checked')::int)
    on conflict (singleton) do update set last_success_at=excluded.last_success_at,
      last_inserted=excluded.last_inserted, last_checked=excluded.last_checked;
  return r;
end $function$;
revoke all on function private.background_import_project_groups(uuid, jsonb) from public, anon, authenticated;
create or replace function public.background_import_project_groups(p_quote uuid, p_items jsonb)
returns jsonb language sql security definer set search_path to '' as $$
  select private.background_import_project_groups(p_quote, p_items);
$$;
revoke all on function public.background_import_project_groups(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.background_import_project_groups(uuid, jsonb) to service_role;

-- The single-project version had the project written in; it is replaced by the version above.
drop function if exists public.background_import_project_groups(jsonb);
drop function if exists private.background_import_project_groups(jsonb);

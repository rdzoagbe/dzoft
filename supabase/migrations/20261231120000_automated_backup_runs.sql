-- DZOFT (31 Dec 2026) — automated weekly encrypted Drive backup: run log + Settings status.
-- Additive only. HELD like the other unapplied migrations: do not apply until the restore
-- drill (#72) passes and Oheneba approves. The Settings UI falls back gracefully before this
-- exists, and the workflow records status only when SUPABASE_SERVICE_ROLE_KEY is configured.
-- No backup content, passphrase or Drive credential is stored here: file names/sizes only.

create table if not exists private.automated_backup_runs (
  id bigint generated always as identity primary key,
  recorded_at timestamptz not null default now(),
  status text not null check (status in ('success','failure')),
  detail text,
  backup_file text,
  auth_file text,
  backup_bytes bigint check (backup_bytes is null or backup_bytes >= 0),
  auth_bytes bigint check (auth_bytes is null or auth_bytes >= 0),
  storage_files integer check (storage_files is null or storage_files >= 0),
  drive_folder_id text,
  github_run_url text
);
create index if not exists automated_backup_runs_recorded
  on private.automated_backup_runs (recorded_at desc);
alter table private.automated_backup_runs enable row level security;
revoke all on private.automated_backup_runs from public, anon, authenticated;

-- Called by the GitHub Actions backup job with the service-role key only.
-- A failure also enqueues an owner push (existing private.owner_push_enqueue),
-- so a broken weekly backup is noticed without opening GitHub.
create or replace function public.record_automated_backup_run(
  p_status text,
  p_detail text default null,
  p_backup_file text default null,
  p_auth_file text default null,
  p_backup_bytes bigint default null,
  p_auth_bytes bigint default null,
  p_storage_files integer default null,
  p_drive_folder_id text default null,
  p_github_run_url text default null
) returns jsonb
language plpgsql volatile security definer set search_path to '' as $f$
declare
  run_id bigint;
begin
  if p_status not in ('success','failure') then
    raise exception 'Invalid automated backup status';
  end if;
  insert into private.automated_backup_runs
    (status, detail, backup_file, auth_file, backup_bytes, auth_bytes,
     storage_files, drive_folder_id, github_run_url)
  values
    (p_status, left(p_detail, 500), left(p_backup_file, 200), left(p_auth_file, 200),
     p_backup_bytes, p_auth_bytes, p_storage_files,
     left(p_drive_folder_id, 200), left(p_github_run_url, 500))
  returning id into run_id;
  if p_status = 'failure' then
    begin
      perform private.owner_push_enqueue(
        'automated_backup_failed',
        'Sauvegarde automatique en échec',
        'La sauvegarde hebdomadaire chiffrée vers Google Drive a échoué. Ouvrez Paramètres › Sauvegardes.',
        'index.html#/parametres',
        'automated-backup');
    exception when others then
      -- Push is best-effort; recording the failure must never fail.
      raise warning 'automated backup push not queued: %', sqlerrm;
    end;
  end if;
  return jsonb_build_object('id', run_id, 'status', p_status);
end $f$;
revoke all on function public.record_automated_backup_run(text, text, text, text, bigint, bigint, integer, text, text)
  from public, anon, authenticated;
grant execute on function public.record_automated_backup_run(text, text, text, text, bigint, bigint, integer, text, text)
  to service_role;

-- Owner-only status for Paramètres › Sauvegardes et données.
create or replace function public.owner_automated_backup_status()
returns jsonb
language plpgsql stable security definer set search_path to '' as $f$
declare
  last_success timestamptz;
  latest record;
begin
  if auth.uid() is null or not public.is_owner() then
    raise exception 'Owner access required';
  end if;
  select max(recorded_at) into last_success
    from private.automated_backup_runs where status = 'success';
  select * into latest
    from private.automated_backup_runs order by recorded_at desc limit 1;
  return jsonb_build_object(
    'configured', true,
    'schedule', 'Dimanche 03:17 UTC',
    'retention', 8,
    'last_success_at', last_success,
    'last_status', latest.status,
    'last_recorded_at', latest.recorded_at,
    'last_detail', latest.detail,
    'last_backup_file', latest.backup_file,
    'last_auth_file', latest.auth_file,
    'last_storage_files', latest.storage_files,
    'stale', (last_success is null or last_success < now() - interval '10 days'));
end $f$;
revoke all on function public.owner_automated_backup_status() from public, anon;
grant execute on function public.owner_automated_backup_status() to authenticated;

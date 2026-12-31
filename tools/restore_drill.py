#!/usr/bin/env python3
"""Ephemeral DZOFT restore drill (GitHub Actions, manual dispatch on main).

Downloads the newest automated backup pair from Google Drive, decrypts and
verifies both archives, restores schema+data into an ephemeral Postgres
(the workflow's Supabase Postgres service container, destroyed with the
runner), then prints only counts and hashes. No client data, file names
from Storage, e-mail addresses or secret values are ever printed; psql
output is captured and sanitized because COPY errors can echo row data.

Secrets come from environment variables only:
  DZOFT_BACKUP_PASSPHRASE, GOOGLE_OAUTH_CLIENT_ID,
  GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REFRESH_TOKEN
Ephemeral database: PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE
(defaults target the workflow service container on localhost).
"""
from __future__ import annotations

import argparse
import hashlib
import io
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import automated_drive_backup as automated  # noqa: E402
import backup_dzoft as backup  # noqa: E402
import backup_dzoft_auth as auth_backup  # noqa: E402

REQUIRED = ("DZOFT_BACKUP_PASSPHRASE", "GOOGLE_OAUTH_CLIENT_ID",
            "GOOGLE_OAUTH_CLIENT_SECRET", "GOOGLE_OAUTH_REFRESH_TOKEN")
PAIR_RE = re.compile(r"^dzoft-auto-(\d{8}-\d{6}Z)\.(dzoftbak|dzoftauth)$")


class DrillError(RuntimeError):
    pass


def config_from_env(env=None):
    env = os.environ if env is None else env
    missing = [n for n in REQUIRED if not automated.env_value(env, n)]
    if missing:
        raise DrillError("Missing required secret(s): " + ", ".join(missing))
    passphrase = automated.env_value(env, "DZOFT_BACKUP_PASSPHRASE")
    if len(passphrase) < 16:
        raise DrillError("DZOFT_BACKUP_PASSPHRASE must be at least 16 characters.")
    return automated.Config(
        passphrase=passphrase,
        supabase_access_token="", db_password="",
        google_client_id=automated.env_value(env, "GOOGLE_OAUTH_CLIENT_ID"),
        google_client_secret=automated.env_value(env, "GOOGLE_OAUTH_CLIENT_SECRET"),
        google_refresh_token=automated.env_value(env, "GOOGLE_OAUTH_REFRESH_TOKEN"),
        folder_name=automated.env_value(env, "GOOGLE_DRIVE_FOLDER_NAME")
        or automated.FOLDER_NAME,
        folder_id=automated.env_value(env, "GOOGLE_DRIVE_FOLDER_ID"),
    )


def find_folder_id(drive, config):
    if config.folder_id:
        return config.folder_id
    name = config.folder_name.replace("\\", "\\\\").replace("'", "\\'")
    query = ("name='" + name + "' and mimeType='application/vnd.google-apps.folder'"
             " and trashed=false")
    url = automated.drive_url("/drive/v3/files", {
        "q": query, "fields": "files(id,name,createdTime)",
        "spaces": "drive", "orderBy": "createdTime"})
    found = drive._json("GET", url).get("files") or []
    if not found:
        raise DrillError("Automated backup Drive folder not found.")
    return found[0]["id"]


def newest_pair(files):
    pairs = {}
    for item in files:
        match = PAIR_RE.match(item.get("name") or "")
        if match:
            pairs.setdefault(match.group(1), {})[match.group(2)] = item
    complete = [stamp for stamp, kinds in pairs.items()
                if "dzoftbak" in kinds and "dzoftauth" in kinds]
    if not complete:
        raise DrillError("No complete .dzoftbak + .dzoftauth pair in Drive folder.")
    stamp = max(complete)
    return stamp, pairs[stamp]["dzoftbak"], pairs[stamp]["dzoftauth"]


# Allowlisted psql error categories. The raw message is never returned:
# COPY/constraint errors can echo row values, and a quoted value containing
# a newline or embedded quotes defeats line-based redaction.
_PSQL_ERROR_CATEGORIES = (
    ("duplicate key", "duplicate key / unique constraint violation"),
    ("unique constraint", "duplicate key / unique constraint violation"),
    ("foreign key constraint", "foreign key constraint violation"),
    ("violates check constraint", "check constraint violation"),
    ("null value in column", "not-null constraint violation"),
    ("invalid input syntax", "invalid input syntax"),
    ("permission denied", "permission denied"),
    ("does not exist", "missing database object"),
    ("already exists", "database object already exists"),
    ("syntax error", "SQL syntax error"),
    ("connection", "database connection failure"),
    ("out of memory", "database out of memory"),
    ("no space left", "database disk full"),
)


def sanitize_psql_error(stderr: bytes, config) -> str:
    """Allowlisted error category only; never any part of the raw message."""
    text = stderr.decode("utf-8", "replace")
    if "ERROR:" not in text:
        return "psql failed without an ERROR line."
    lowered = text.lower()
    for needle, category in _PSQL_ERROR_CATEGORIES:
        if needle in lowered:
            return category + " (details redacted)."
    return "psql error (details redacted)."


def pg_env(env=None):
    env = os.environ if env is None else env
    # Drop every inherited PG* variable, then set only the connection
    # parameters the drill itself controls. Inherited overrides such as
    # PGHOSTADDR (which libpq prefers over PGHOST), PGSERVICE/PGSERVICEFILE
    # or PGOPTIONS could otherwise redirect the restore SQL to a
    # non-disposable database despite the local-host guard below. Backup
    # secrets are likewise kept out of the psql child process.
    out = {name: value for name, value in env.items()
           if not name.startswith("PG") and name not in REQUIRED}
    out["PGHOST"] = env.get("PGHOST") or "127.0.0.1"
    out["PGPORT"] = env.get("PGPORT") or "5432"
    out["PGUSER"] = env.get("PGUSER") or "postgres"
    out["PGDATABASE"] = env.get("PGDATABASE") or "postgres"
    if env.get("PGPASSWORD"):
        out["PGPASSWORD"] = env["PGPASSWORD"]
    out["PGCONNECT_TIMEOUT"] = "10"
    out["PGPASSFILE"] = os.devnull
    out["PGSERVICEFILE"] = os.devnull
    # Guard: the drill must never point at production.
    if out["PGHOST"] not in ("127.0.0.1", "localhost", "::1", "postgres"):
        raise DrillError("Refusing non-local PGHOST for restore drill.")
    if not out["PGPORT"].isdigit() or not 1 <= int(out["PGPORT"]) <= 65535:
        raise DrillError("Refusing invalid PGPORT for restore drill.")
    return out


def run_psql(sql_bytes, config, *, env=None, psql="psql", runner=subprocess.run):
    proc = runner([psql, "-X", "-q", "-v", "ON_ERROR_STOP=1",
                   "-v", "VERBOSITY=terse"],
                  input=sql_bytes, capture_output=True, env=pg_env(env))
    if proc.returncode != 0:
        raise DrillError("Restore step failed: "
                         + sanitize_psql_error(proc.stderr, config))
    return proc.stdout


def table_counts(config, *, env=None, psql="psql", runner=subprocess.run):
    counts_sql = (
        "select schemaname || '.' || tablename || '=' || "
        "(xpath('/row/cnt/text()', query_to_xml("
        "format('select count(*) as cnt from %I.%I', schemaname, tablename),"
        " false, true, '')))[1]::text "
        "from pg_tables where schemaname in ('public','private') order by 1;")
    proc = runner([psql, "-X", "-q", "-A", "-t", "-v", "ON_ERROR_STOP=1",
                   "-c", counts_sql],
                  capture_output=True, env=pg_env(env))
    if proc.returncode != 0:
        raise DrillError("Count step failed: "
                         + sanitize_psql_error(proc.stderr, config))
    rows = [line.strip() for line in
            proc.stdout.decode("utf-8", "replace").splitlines() if "=" in line]
    if not rows:
        raise DrillError("No public/private tables found after restore.")
    return rows


def drill(config, *, drive=None, env=None, psql="psql", runner=subprocess.run):
    drive = drive or automated.DriveClient(config)
    folder_id = find_folder_id(drive, config)
    stamp, bak_item, auth_item = newest_pair(drive.list_folder_files(folder_id))
    bak_bytes = drive.download(bak_item["id"])
    auth_bytes = drive.download(auth_item["id"])
    print("Backup pair stamp:", stamp)
    print("Archive SHA-256:", hashlib.sha256(bak_bytes).hexdigest())
    print("Auth ledger SHA-256:", hashlib.sha256(auth_bytes).hexdigest())

    plain, manifest = backup.verified_archive(bak_bytes, config.passphrase)
    inventory = auth_backup.verify_inventory(auth_bytes, config.passphrase)
    print("Decrypt + manifest verify: PASS")
    print("Auth accounts in ledger:", inventory["active_user_count"])
    print("Storage objects in archive:", manifest["storage"]["files"],
          "| status:", manifest["storage"]["status"])
    # "verified_empty_by_cli" is the producer's independently verified
    # empty-bucket state (zero objects, validated by verified_archive);
    # skipped/not-exported Storage remains incomplete and is rejected.
    if manifest["storage"]["status"] not in ("exported",
                                              "verified_empty_by_cli"):
        raise DrillError("Storage was not exported in this backup; drill incomplete.")

    with zipfile.ZipFile(io.BytesIO(plain)) as z:
        schema = z.read("database/schema.sql")
        data = z.read("database/data.sql")
        storage_hashes = sorted(
            manifest["files"][name]["sha256"] for name in manifest["files"]
            if name.startswith("storage/client-files/"))
    aggregate = hashlib.sha256("".join(storage_hashes).encode()).hexdigest()
    print("Storage aggregate SHA-256:", aggregate)

    workdir = Path(tempfile.mkdtemp(prefix="dzoft-restore-drill-"))
    try:
        os.chmod(workdir, 0o700)
        # Roles/extensions/auth/storage stubs are provided by the Supabase
        # Postgres service image; roles.sql is hash-verified in the manifest
        # but deliberately not applied (it can create LOGIN roles).
        run_psql(schema, config, env=env, psql=psql, runner=runner)
        print("Schema restore: PASS")
        run_psql(data, config, env=env, psql=psql, runner=runner)
        print("Data restore: PASS")
        for row in table_counts(config, env=env, psql=psql, runner=runner):
            print("Table count:", row)
    finally:
        shutil.rmtree(workdir, ignore_errors=True)
    print("PASS: ephemeral database-stage restore drill completed "
          "(partial: Storage objects, Auth re-association and login are "
          "not restored by this drill); database is destroyed with the "
          "runner.")
    return stamp


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="DZOFT ephemeral restore drill")
    parser.add_argument("--check-config", action="store_true",
                        help="Check required secret names are present (names only)")
    args = parser.parse_args(argv)
    config = None
    try:
        config = config_from_env()
        if args.check_config:
            print("Restore drill secrets configured (names only):",
                  ", ".join(REQUIRED))
            return 0
        drill(config)
        return 0
    except Exception as exc:  # noqa: BLE001 - sanitized single-line failure
        print("ERROR: restore drill failed: "
              + automated.scrub(str(exc), config), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

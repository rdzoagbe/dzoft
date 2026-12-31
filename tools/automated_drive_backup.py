#!/usr/bin/env python3
"""DZOFT weekly automated encrypted backup to Google Drive.

Runs unattended (GitHub Actions, schedule/dispatch on main only). Secrets come
from environment variables only and are never printed. Two encrypted files are
uploaded per run, both sealed before they leave the runner:

  dzoft-auto-<UTC stamp>.dzoftbak   database schema/data/roles + Storage PDFs
  dzoft-auto-<UTC stamp>.dzoftauth  Auth recovery ledger (no credentials)

The Drive folder is created by this app (scope drive.file can only see files
the app itself created), uploads are verified by re-downloading and decrypting
locally, and retention (keep 8 of each type) runs only after both uploads
verify. Nothing is ever deleted after a failed upload/verification.

See docs/automated-drive-backup.md for setup, secret names and restore plan.
"""
from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parent))
import backup_dzoft as backup  # noqa: E402
import backup_dzoft_auth as auth_backup  # noqa: E402
import backup_dzoft_native as native  # noqa: E402

FOLDER_NAME = "DZOFT – Sauvegardes automatiques"
RETENTION_KEEP = 8
DEFAULT_DB_HOST = "aws-1-eu-west-3.pooler.supabase.com"
DEFAULT_DB_USER = "postgres." + backup.PROJECT_REF
DEFAULT_DB_PORT = 5432
SUPABASE_URL = "https://" + backup.PROJECT_REF + ".supabase.co"
FILE_RE = re.compile(r"^dzoft-auto-\d{8}-\d{6}Z\.(dzoftbak|dzoftauth)$")

REQUIRED_SECRETS = (
    "DZOFT_BACKUP_PASSPHRASE",
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_DB_PASSWORD",
    "GOOGLE_OAUTH_CLIENT_ID",
    "GOOGLE_OAUTH_CLIENT_SECRET",
    "GOOGLE_OAUTH_REFRESH_TOKEN",
)


class AutomatedBackupError(RuntimeError):
    pass


@dataclass
class Config:
    passphrase: str
    supabase_access_token: str
    db_password: str
    google_client_id: str
    google_client_secret: str
    google_refresh_token: str
    db_host: str = DEFAULT_DB_HOST
    db_user: str = DEFAULT_DB_USER
    db_port: int = DEFAULT_DB_PORT
    folder_name: str = FOLDER_NAME
    folder_id: str = ""
    retention: int = RETENTION_KEEP
    service_role_key: str = ""
    supabase_url: str = SUPABASE_URL
    github_run_url: str = ""

    def secret_values(self) -> list[str]:
        return [v for v in (self.passphrase, self.supabase_access_token,
                            self.db_password, self.google_client_secret,
                            self.google_refresh_token, self.service_role_key) if v]


def env_value(env: dict, name: str, default: str = "") -> str:
    """Env value with surrounding whitespace removed.

    Secrets pasted into GitHub often pick up a leading/trailing space or
    newline; left in place that breaks HTTP headers/URLs (control-character
    errors) and token exchanges. Internal characters are never touched.
    """
    return (env.get(name) or default).strip()


def missing_secrets(env: dict) -> list[str]:
    return [name for name in REQUIRED_SECRETS if not env_value(env, name)]


def config_from_env(env: dict | None = None) -> Config:
    env = os.environ if env is None else env
    missing = missing_secrets(env)
    if missing:
        raise AutomatedBackupError(
            "Missing required secret(s): " + ", ".join(missing) +
            ". Set them as GitHub Actions repository secrets (see "
            "docs/automated-drive-backup.md). No backup was attempted.")
    passphrase = env_value(env, "DZOFT_BACKUP_PASSPHRASE")
    if len(passphrase) < 16:
        raise AutomatedBackupError(
            "DZOFT_BACKUP_PASSPHRASE must be at least 16 characters.")
    try:
        port = int(env_value(env, "SUPABASE_DB_PORT") or DEFAULT_DB_PORT)
        retention = int(env_value(env, "DZOFT_BACKUP_RETENTION") or RETENTION_KEEP)
    except ValueError as exc:
        raise AutomatedBackupError("SUPABASE_DB_PORT / DZOFT_BACKUP_RETENTION must be numbers.") from exc
    if not 1 <= retention <= 52:
        raise AutomatedBackupError("DZOFT_BACKUP_RETENTION must be between 1 and 52.")
    host, user = native.checked_target(
        env_value(env, "SUPABASE_DB_HOST") or DEFAULT_DB_HOST,
        env_value(env, "SUPABASE_DB_USER") or DEFAULT_DB_USER, port)
    run_url = ""
    server_url = env_value(env, "GITHUB_SERVER_URL")
    repository = env_value(env, "GITHUB_REPOSITORY")
    run_id = env_value(env, "GITHUB_RUN_ID")
    if server_url and repository and run_id:
        run_url = (server_url.rstrip("/") + "/" + repository
                   + "/actions/runs/" + run_id)
    return Config(
        passphrase=passphrase,
        supabase_access_token=env_value(env, "SUPABASE_ACCESS_TOKEN"),
        db_password=env_value(env, "SUPABASE_DB_PASSWORD"),
        google_client_id=env_value(env, "GOOGLE_OAUTH_CLIENT_ID"),
        google_client_secret=env_value(env, "GOOGLE_OAUTH_CLIENT_SECRET"),
        google_refresh_token=env_value(env, "GOOGLE_OAUTH_REFRESH_TOKEN"),
        db_host=host, db_user=user, db_port=port,
        folder_name=env_value(env, "GOOGLE_DRIVE_FOLDER_NAME") or FOLDER_NAME,
        folder_id=env_value(env, "GOOGLE_DRIVE_FOLDER_ID"),
        retention=retention,
        service_role_key=env_value(env, "SUPABASE_SERVICE_ROLE_KEY"),
        github_run_url=run_url,
    )


def scrub(text: str, config: Config | None) -> str:
    out = str(text)
    if config:
        for value in config.secret_values():
            if value:
                out = out.replace(value, "[redacted]")
    return out[:500]


# ---------------------------------------------------------------- HTTP layer
# Injectable for tests: callable(method, url, headers, body) ->
# (status, response_headers_dict_lowercase, body_bytes)
def urllib_http(method: str, url: str, headers: dict, body: bytes | None):
    request = urllib.request.Request(url, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return response.status, {k.lower(): v for k, v in response.headers.items()}, response.read()
    except urllib.error.HTTPError as exc:
        return exc.code, {k.lower(): v for k, v in exc.headers.items()}, exc.read()


def drive_url(path: str, params: dict | None = None) -> str:
    """Build a Drive API URL with every query value percent-encoded.

    Raw concatenation put a literal space in ``orderBy=createdTime desc``,
    which urllib rejects as a control character. urlencode encodes spaces,
    commas, parentheses and quotes in q/fields/orderBy consistently.

    A path without its leading slash is normalised: concatenating
    "files" produced host "www.googleapis.comfiles", which fails DNS
    resolution (restore drill run #2).
    """
    if not path.startswith("/"):
        path = "/" + path
    url = "https://www.googleapis.com" + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    return url


def drive_file_url(file_id: str, params: dict | None = None) -> str:
    return drive_url(
        "/drive/v3/files/" + urllib.parse.quote(file_id, safe=""), params)


class DriveClient:
    """Minimal Google Drive v3 client, scope drive.file, refresh-token auth."""

    def __init__(self, config: Config, http=urllib_http):
        self.config = config
        self.http = http
        self._access_token = ""

    def _call(self, method, url, headers=None, body=None, ok=(200,)):
        status, resp_headers, payload = self.http(method, url, headers or {}, body)
        if status not in ok:
            # Never echo response bodies wholesale: they can carry file names.
            raise AutomatedBackupError(
                "Google Drive request failed (HTTP " + str(status) + ") for "
                + method + " " + urllib.parse.urlparse(url).path + ".")
        return status, resp_headers, payload

    def access_token(self) -> str:
        if self._access_token:
            return self._access_token
        body = urllib.parse.urlencode({
            "client_id": self.config.google_client_id,
            "client_secret": self.config.google_client_secret,
            "refresh_token": self.config.google_refresh_token,
            "grant_type": "refresh_token",
        }).encode()
        _, _, payload = self._call(
            "POST", "https://oauth2.googleapis.com/token",
            {"Content-Type": "application/x-www-form-urlencoded"}, body)
        try:
            token = json.loads(payload)["access_token"]
        except (ValueError, KeyError, TypeError) as exc:
            raise AutomatedBackupError(
                "Google OAuth refresh failed. Check the OAuth client is "
                "'In production' (Testing refresh tokens expire after 7 days) "
                "and re-mint GOOGLE_OAUTH_REFRESH_TOKEN.") from exc
        self._access_token = token
        return token

    def _auth(self, extra=None):
        headers = {"Authorization": "Bearer " + self.access_token()}
        headers.update(extra or {})
        return headers

    def _json(self, method, url, obj=None, ok=(200,)):
        body = json.dumps(obj).encode() if obj is not None else None
        headers = self._auth({"Content-Type": "application/json"} if body else None)
        _, _, payload = self._call(method, url, headers, body, ok=ok)
        return json.loads(payload) if payload else {}

    def find_or_create_folder(self) -> str:
        if self.config.folder_id:
            return self.config.folder_id
        name = self.config.folder_name.replace("\\", "\\\\").replace("'", "\\'")
        query = ("name='" + name + "' and mimeType='application/vnd.google-apps.folder'"
                 " and trashed=false")
        url = drive_url("/drive/v3/files", {
            "q": query, "fields": "files(id,name,createdTime)",
            "spaces": "drive", "orderBy": "createdTime"})
        found = self._json("GET", url).get("files") or []
        if found:
            return found[0]["id"]
        created = self._json(
            "POST", drive_url("/drive/v3/files", {"fields": "id,name"}),
            {"name": self.config.folder_name,
             "mimeType": "application/vnd.google-apps.folder",
             "description": "Sauvegardes automatiques DZOFT chiffrées (AES-256-GCM)."})
        return created["id"]

    def list_folder_files(self, folder_id: str) -> list[dict]:
        safe_id = folder_id.replace("\\", "\\\\").replace("'", "\\'")
        query = "'" + safe_id + "' in parents and trashed=false"
        url = drive_url("/drive/v3/files", {
            "q": query,
            "fields": "files(id,name,size,md5Checksum,createdTime)",
            "spaces": "drive", "pageSize": 1000,
            "orderBy": "createdTime desc"})
        return self._json("GET", url).get("files") or []

    def upload(self, folder_id: str, name: str, data: bytes) -> dict:
        """Resumable upload in 8 MiB chunks; returns verified metadata."""
        metadata = {"name": name, "parents": [folder_id],
                    "mimeType": "application/octet-stream",
                    "description": "Sauvegarde automatique DZOFT chiffrée (AES-256-GCM)."}
        _, headers, _ = self._call(
            "POST",
            drive_url("/upload/drive/v3/files", {
                "uploadType": "resumable",
                "fields": "id,name,size,md5Checksum,createdTime"}),
            self._auth({"Content-Type": "application/json",
                        "X-Upload-Content-Type": "application/octet-stream",
                        "X-Upload-Content-Length": str(len(data))}),
            json.dumps(metadata).encode())
        session = headers.get("location")
        if not session:
            raise AutomatedBackupError("Google Drive did not start a resumable upload.")
        chunk = 8 * 1024 * 1024
        offset = 0
        result = {}
        while offset < len(data) or not result:
            part = data[offset:offset + chunk]
            end = offset + len(part) - 1
            status, resp_headers, payload = self._call(
                "PUT", session,
                {"Content-Length": str(len(part)),
                 "Content-Range": "bytes %d-%d/%d" % (offset, end, len(data))},
                part, ok=(200, 201, 308))
            if status in (200, 201):
                result = json.loads(payload) if payload else {}
                break
            # 308 Resume Incomplete: honour the server-reported range.
            received = resp_headers.get("range", "")
            match = re.fullmatch(r"bytes=0-(\d+)", received or "")
            offset = int(match.group(1)) + 1 if match else end + 1
            if offset >= len(data):
                raise AutomatedBackupError("Google Drive upload did not complete.")
        if not result.get("id"):
            raise AutomatedBackupError("Google Drive upload returned no file id.")
        return result

    def metadata(self, file_id: str) -> dict:
        return self._json(
            "GET", drive_file_url(file_id, {
                "fields": "id,name,size,md5Checksum,createdTime"}))

    def download(self, file_id: str) -> bytes:
        _, _, payload = self._call(
            "GET", drive_file_url(file_id, {"alt": "media"}), self._auth())
        return payload

    def delete(self, file_id: str) -> None:
        self._call("DELETE",
                   drive_file_url(file_id),
                   self._auth(), None, ok=(200, 204))


def retention_candidates(files: list[dict], keep: int) -> list[dict]:
    """Oldest automated files beyond `keep` per type. Only exact automated
    names are ever candidates; manual backups and other files are untouched."""
    by_type: dict[str, list[dict]] = {}
    for item in files:
        match = FILE_RE.match(item.get("name") or "")
        if match and item.get("id"):
            by_type.setdefault(match.group(1), []).append(item)
    doomed = []
    for items in by_type.values():
        ordered = sorted(items, key=lambda f: (f.get("createdTime") or "", f.get("name") or ""),
                         reverse=True)
        doomed.extend(ordered[keep:])
    return doomed


# ------------------------------------------------------------- archive build
def pg_env(config: Config) -> dict:
    env = dict(os.environ)
    env.update({
        "PGHOST": config.db_host, "PGPORT": str(config.db_port),
        "PGUSER": config.db_user, "PGDATABASE": "postgres",
        "PGPASSWORD": config.db_password, "PGCONNECT_TIMEOUT": "20",
        "PGSSLMODE": "require",
    })
    return env


def run_psql(config: Config, sql: str, psql: str | None = None) -> bytes:
    binary = psql or shutil.which("psql")
    if not binary:
        raise AutomatedBackupError("psql not found on the runner.")
    result = subprocess.run(
        [binary, "-X", "-A", "-t", "-q", "-v", "ON_ERROR_STOP=1",
         "--dbname=postgres", "--command", sql],
        stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        env=pg_env(config), check=False, timeout=300)
    if result.returncode:
        raise AutomatedBackupError(
            "Read-only database query failed. Check SUPABASE_DB_PASSWORD and "
            "the session-pooler host/user. No backup was marked successful.")
    return result.stdout


def storage_count(config: Config, psql: str | None = None) -> int:
    out = run_psql(config,
                   "select count(*) from storage.objects where bucket_id = 'client-files';",
                   psql).decode("ascii", "replace").strip()
    if not out.isdecimal():
        raise AutomatedBackupError("Could not verify the client-files Storage count.")
    return int(out)


@dataclass
class BuiltArchives:
    stamp: str
    backup_name: str
    backup_bytes: bytes
    auth_name: str
    auth_bytes: bytes
    storage_files: int
    detail: dict = field(default_factory=dict)


def build_archives(config: Config, workdir: Path, *,
                   count_fn=storage_count, backup_fn=None, psql: str | None = None,
                   now: datetime | None = None) -> BuiltArchives:
    """Create both encrypted archives in a private temp dir (runner only)."""
    count = count_fn(config, psql) if count_fn is storage_count else count_fn(config)
    stamp = (now or datetime.now(timezone.utc)).strftime("%Y%m%d-%H%M%SZ")
    dest = workdir / "archives"
    dest.mkdir(parents=True, exist_ok=True, mode=0o700)

    os.environ["DZOFT_BACKUP_NONINTERACTIVE"] = "1"
    # Overwrite, not setdefault: the raw env may carry pasted whitespace,
    # the config values are already stripped.
    os.environ["SUPABASE_ACCESS_TOKEN"] = config.supabase_access_token
    os.environ["SUPABASE_DB_PASSWORD"] = config.db_password
    args = argparse.Namespace(destination=dest, skip_storage=False,
                              expected_storage_count=count, passphrase_env=None)
    produced = (backup_fn or backup.do_backup)(args, passphrase=config.passphrase)
    backup_bytes = Path(produced).read_bytes()
    # Decrypt-verify locally before anything leaves the runner.
    _, manifest = backup.verified_archive(backup_bytes, config.passphrase)
    if manifest["storage"]["status"] not in ("exported", "verified_empty_by_cli"):
        raise AutomatedBackupError("Storage was not fully exported; refusing to upload.")

    payload = run_psql(config, auth_backup.AUTH_INVENTORY_QUERY, psql).strip()
    inventory = auth_backup.validate_inventory(payload)
    auth_bytes = auth_backup.seal_inventory(payload, config.passphrase)
    auth_backup.verify_inventory(auth_bytes, config.passphrase)

    return BuiltArchives(
        stamp=stamp,
        backup_name="dzoft-auto-" + stamp + ".dzoftbak",
        backup_bytes=backup_bytes,
        auth_name="dzoft-auto-" + stamp + ".dzoftauth",
        auth_bytes=auth_bytes,
        storage_files=count,
        detail={"accounts": inventory["active_user_count"],
                "storage_status": manifest["storage"]["status"]},
    )


def verify_uploaded(drive: DriveClient, uploaded: dict, name: str, data: bytes,
                    config: Config) -> None:
    meta = drive.metadata(uploaded["id"])
    if meta.get("name") != name or int(meta.get("size") or -1) != len(data):
        raise AutomatedBackupError("Drive metadata mismatch for " + name + "; retention skipped.")
    md5 = meta.get("md5Checksum")
    if md5 and md5 != hashlib.md5(data).hexdigest():
        raise AutomatedBackupError("Drive checksum mismatch for " + name + "; retention skipped.")
    downloaded = drive.download(uploaded["id"])
    if hashlib.sha256(downloaded).hexdigest() != hashlib.sha256(data).hexdigest():
        raise AutomatedBackupError("Downloaded copy differs for " + name + "; retention skipped.")
    if name.endswith(".dzoftbak"):
        backup.verified_archive(downloaded, config.passphrase)
    else:
        auth_backup.verify_inventory(downloaded, config.passphrase)


# -------------------------------------------------------------- status record
def record_status(config: Config, status: str, detail: str = "",
                  built: BuiltArchives | None = None, folder_id: str = "",
                  http=urllib_http) -> bool:
    """Best-effort status row via service-role RPC. Never fails the backup."""
    if not config.service_role_key:
        print("WARNING: SUPABASE_SERVICE_ROLE_KEY not set; Settings status "
              "will not be updated for this run.")
        return False
    body = json.dumps({
        "p_status": status,
        "p_detail": scrub(detail, config),
        "p_backup_file": built.backup_name if built else None,
        "p_auth_file": built.auth_name if built else None,
        "p_backup_bytes": len(built.backup_bytes) if built else None,
        "p_auth_bytes": len(built.auth_bytes) if built else None,
        "p_storage_files": built.storage_files if built else None,
        "p_drive_folder_id": folder_id or None,
        "p_github_run_url": config.github_run_url or None,
    }).encode()
    try:
        code, _, _ = http(
            "POST", config.supabase_url + "/rest/v1/rpc/record_automated_backup_run",
            {"apikey": config.service_role_key,
             "Authorization": "Bearer " + config.service_role_key,
             "Content-Type": "application/json"}, body)
    except Exception:
        print("WARNING: could not record backup status in Supabase.")
        return False
    if code not in (200, 201, 204):
        print("WARNING: Supabase status record returned HTTP " + str(code)
              + " (migration applied? service-role key correct?).")
        return False
    return True


def run(config: Config, *, drive: DriveClient | None = None,
        build_fn=build_archives, http=urllib_http) -> BuiltArchives:
    drive = drive or DriveClient(config, http=http)
    with tempfile.TemporaryDirectory(prefix="dzoft-auto-backup-") as scratch:
        built = build_fn(config, Path(scratch))
        folder_id = drive.find_or_create_folder()
        uploaded = []
        try:
            up_backup = drive.upload(folder_id, built.backup_name, built.backup_bytes); uploaded.append(up_backup)
            verify_uploaded(drive, up_backup, built.backup_name, built.backup_bytes, config)
            up_auth = drive.upload(folder_id, built.auth_name, built.auth_bytes); uploaded.append(up_auth)
            verify_uploaded(drive, up_auth, built.auth_name, built.auth_bytes, config)
        except Exception:
            for item in uploaded:
                try: drive.delete(item["id"])
                except Exception: pass
            raise
        # Retention only after BOTH uploads verified by re-download + decrypt.
        doomed = retention_candidates(drive.list_folder_files(folder_id), config.retention)
        for item in doomed:
            drive.delete(item["id"])
        print("PASS: automated encrypted backup uploaded and verified.")
        print("Files:", built.backup_name, "+", built.auth_name)
        print("Storage objects included:", built.storage_files)
        print("Retention: kept newest", config.retention, "of each type;",
              len(doomed), "older file(s) deleted.")
        record_status(config, "success",
                      "Uploaded and verified " + built.backup_name, built, folder_id, http=http)
        return built


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="DZOFT automated encrypted Drive backup")
    parser.add_argument("--check-config", action="store_true",
                        help="Only check required secret names are present (values never printed)")
    args = parser.parse_args(argv)
    if args.check_config:
        missing = missing_secrets(os.environ)
        for name in REQUIRED_SECRETS:
            print(name + ": " + ("MISSING" if name in missing else "present"))
        print("SUPABASE_SERVICE_ROLE_KEY: "
              + ("present" if env_value(os.environ, "SUPABASE_SERVICE_ROLE_KEY") else "absent (optional, Settings status off)"))
        if missing:
            print("ERROR: set the missing GitHub Actions secrets; see docs/automated-drive-backup.md",
                  file=sys.stderr)
            return 2
        try:
            config_from_env()
        except (AutomatedBackupError, backup.BackupError) as exc:
            print("ERROR:", scrub(str(exc), None), file=sys.stderr)
            return 2
        print("Configuration OK (no backup attempted).")
        return 0
    config = None
    try:
        config = config_from_env()
        run(config)
        return 0
    except Exception as exc:  # record + alert, never leak secret values
        message = scrub(str(exc) or exc.__class__.__name__, config)
        print("ERROR: automated backup failed:", message, file=sys.stderr)
        if config is not None:
            record_status(config, "failure", message)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

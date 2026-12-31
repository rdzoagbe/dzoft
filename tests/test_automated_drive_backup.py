#!/usr/bin/env python3
"""Synthetic tests for the automated Drive backup. No production access,
no real secrets, fake Drive HTTP only."""
from __future__ import annotations

import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import unittest
import urllib.parse
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


auto = load("automated_drive_backup", "automated_drive_backup.py")
oauth_setup = load("google_drive_oauth_setup", "google_drive_oauth_setup.py")
backup = auto.backup
auth_backup = auto.auth_backup

PASS = "synthetic-passphrase-24chars"
ENV = {
    "DZOFT_BACKUP_PASSPHRASE": PASS,
    "SUPABASE_ACCESS_TOKEN": "sbp_synthetic",
    "SUPABASE_DB_PASSWORD": "db-synthetic",
    "GOOGLE_OAUTH_CLIENT_ID": "123-abc.apps.googleusercontent.com",
    "GOOGLE_OAUTH_CLIENT_SECRET": "google-synthetic",
    "GOOGLE_OAUTH_REFRESH_TOKEN": "refresh-synthetic",
}


def fake_archives():
    payload = {"database/schema.sql": b"CREATE TABLE fake(id int);",
               "database/data.sql": b"INSERT INTO fake VALUES (1);",
               "database/roles.sql": b"-- roles",
               "storage/client-files/invoice.pdf": b"%PDF synthetic"}
    sealed = backup.seal(backup.build_zip(
        payload, backup.PROJECT_REF,
        {"bucket": backup.BUCKET, "status": "exported", "files": 1}), PASS)
    ledger = json.dumps({
        "format": auth_backup.FORMAT, "source_project_ref": backup.PROJECT_REF,
        "captured_at_utc": "2026-12-31T03:17:00Z", "active_user_count": 1,
        "accounts": [{
            "source_user_id": str(uuid.UUID(int=1)), "email": "owner@example.test",
            "email_confirmed": True, "owner_claim": True, "providers": ["email"],
            "verified_factor_types": [], "registered_passkeys": 0,
            "client_refs": 0, "lead_refs": 0, "notification_settings_refs": 0}],
    }).encode()
    return auto.BuiltArchives(
        stamp="20261231-031700Z",
        backup_name="dzoft-auto-20261231-031700Z.dzoftbak", backup_bytes=sealed,
        auth_name="dzoft-auto-20261231-031700Z.dzoftauth",
        auth_bytes=auth_backup.seal_inventory(ledger, PASS),
        storage_files=1)


class FakeDrive:
    """In-memory Drive v3 + OAuth + Supabase RPC fake."""

    def __init__(self, existing=None, corrupt_download=False):
        self.files = {}          # id -> {name, data, createdTime, parents}
        self.deleted = []
        self.rpc = []
        self.urls = []
        self.corrupt = corrupt_download
        self._seq = 0
        self._sessions = {}
        for name, created in (existing or []):
            self._add(name, b"old-" + name.encode(), created, "folder-1")

    def _add(self, name, data, created, parent):
        self._seq += 1
        fid = "file-%d" % self._seq
        self.files[fid] = {"id": fid, "name": name, "data": data,
                           "createdTime": created, "parents": [parent]}
        return fid

    def _meta(self, item):
        return {"id": item["id"], "name": item["name"], "size": str(len(item["data"])),
                "md5Checksum": hashlib.md5(item["data"]).hexdigest(),
                "createdTime": item["createdTime"]}

    def __call__(self, method, url, headers, body):
        self.urls.append(url)
        parsed = urllib.parse.urlparse(url)
        path, query = parsed.path, urllib.parse.parse_qs(parsed.query)
        if url.startswith("https://oauth2.googleapis.com/token"):
            assert b"grant_type=refresh_token" in body
            return 200, {}, json.dumps({"access_token": "ya29.synthetic"}).encode()
        if "/rest/v1/rpc/record_automated_backup_run" in path:
            self.rpc.append(json.loads(body))
            assert headers["Authorization"].startswith("Bearer ")
            return 200, {}, b'{"id":1}'
        if method == "POST" and path == "/upload/drive/v3/files":
            meta = json.loads(body)
            self._seq += 1
            session = "https://upload.example.test/session-%d" % self._seq
            self._sessions[session] = meta
            return 200, {"location": session}, b""
        if method == "PUT" and url in self._sessions:
            meta = self._sessions.pop(url)
            fid = self._add(meta["name"], body, "2026-12-31T03:17:00.000Z",
                            meta["parents"][0])
            return 201, {}, json.dumps(self._meta(self.files[fid])).encode()
        if method == "GET" and path == "/drive/v3/files":
            q = query["q"][0]
            if "application/vnd.google-apps.folder" in q:
                return 200, {}, json.dumps({"files": [
                    {"id": "folder-1", "name": auto.FOLDER_NAME}]}).encode()
            items = [self._meta(f) for f in self.files.values()]
            return 200, {}, json.dumps({"files": items}).encode()
        if method == "GET" and path.startswith("/drive/v3/files/"):
            item = self.files[path.rsplit("/", 1)[1]]
            if query.get("alt") == ["media"]:
                data = item["data"][:-1] + bytes([item["data"][-1] ^ 1]) if self.corrupt else item["data"]
                return 200, {}, data
            return 200, {}, json.dumps(self._meta(item)).encode()
        if method == "DELETE" and path.startswith("/drive/v3/files/"):
            fid = path.rsplit("/", 1)[1]
            self.deleted.append(self.files.pop(fid)["name"])
            return 204, {}, b""
        raise AssertionError("unexpected request " + method + " " + url)



class DriveUrlEncodingTests(unittest.TestCase):
    def test_order_by_desc_is_percent_encoded(self):
        fake = FakeDrive(existing=[("dzoft-auto-20261201-031700Z.dzoftbak",
                                    "2026-12-01T03:17:00.000Z")])
        client = auto.DriveClient(auto.config_from_env(dict(ENV)), http=fake)
        client.list_folder_files("folder-1")
        url = fake.urls[-1]
        self.assertNotIn(" ", url)
        self.assertIn("orderBy=createdTime+desc", url)
        query = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
        self.assertEqual(query["orderBy"], ["createdTime desc"])
        self.assertEqual(query["fields"],
                         ["files(id,name,size,md5Checksum,createdTime)"])
        self.assertEqual(query["q"], ["'folder-1' in parents and trashed=false"])

    def test_all_drive_urls_have_no_raw_spaces_or_unencoded_ids(self):
        fake = FakeDrive()
        client = auto.DriveClient(auto.config_from_env(dict(ENV)), http=fake)
        self.assertEqual(client.find_or_create_folder(), "folder-1")
        for url in fake.urls:
            self.assertNotIn(" ", url)
        weird = auto.drive_file_url("a/b c?d", {"alt": "media"})
        self.assertIn("/drive/v3/files/a%2Fb%20c%3Fd?alt=media", weird)
        upload = auto.drive_url("/upload/drive/v3/files", {
            "uploadType": "resumable",
            "fields": "id,name,size,md5Checksum,createdTime"})
        self.assertNotIn(" ", upload)
        self.assertEqual(
            urllib.parse.parse_qs(urllib.parse.urlparse(upload).query)["fields"],
            ["id,name,size,md5Checksum,createdTime"])

    def test_drive_url_normalises_missing_leading_slash(self):
        # Regression: "files" concatenated onto the host gave
        # www.googleapis.comfiles and DNS resolution failed.
        url = auto.drive_url("drive/v3/files", {"q": "x"})
        parsed = urllib.parse.urlparse(url)
        self.assertEqual(parsed.netloc, "www.googleapis.com")
        self.assertEqual(parsed.path, "/drive/v3/files")

class ConfigTests(unittest.TestCase):
    def test_missing_secrets_named_without_values(self):
        self.assertEqual(auto.missing_secrets({}), list(auto.REQUIRED_SECRETS))
        with self.assertRaises(auto.AutomatedBackupError) as ctx:
            auto.config_from_env({"DZOFT_BACKUP_PASSPHRASE": "short"})
        self.assertIn("SUPABASE_ACCESS_TOKEN", str(ctx.exception))
        self.assertNotIn("short", str(ctx.exception))

    def test_defaults_are_documented_pooler(self):
        config = auto.config_from_env(dict(ENV))
        self.assertEqual(config.db_host, "aws-1-eu-west-3.pooler.supabase.com")
        self.assertEqual(config.db_user, "postgres.rzghbvmszbjlqkdjzpxc")
        self.assertEqual(config.db_port, 5432)
        self.assertEqual(config.retention, 8)
        self.assertEqual(config.folder_name, "DZOFT – Sauvegardes automatiques")

    def test_env_whitespace_stripped_from_secrets_and_config(self):
        padded = {name: "  " + value + "\n" for name, value in ENV.items()}
        padded.update({
            "SUPABASE_SERVICE_ROLE_KEY": "\tservice-synthetic ",
            "SUPABASE_DB_HOST": " aws-1-eu-west-3.pooler.supabase.com ",
            "SUPABASE_DB_USER": " postgres.rzghbvmszbjlqkdjzpxc\n",
            "SUPABASE_DB_PORT": " 5432 ",
            "DZOFT_BACKUP_RETENTION": " 8\n",
            "GOOGLE_DRIVE_FOLDER_NAME": "  Sauvegardes test  ",
            "GOOGLE_DRIVE_FOLDER_ID": " folder-1 ",
            "GITHUB_SERVER_URL": " https://github.com/ ",
            "GITHUB_REPOSITORY": " rdzoagbe/dzoft ",
            "GITHUB_RUN_ID": " 123 ",
        })
        config = auto.config_from_env(padded)
        self.assertEqual(config.passphrase, PASS)
        self.assertEqual(config.supabase_access_token, ENV["SUPABASE_ACCESS_TOKEN"])
        self.assertEqual(config.db_password, ENV["SUPABASE_DB_PASSWORD"])
        self.assertEqual(config.google_client_id, ENV["GOOGLE_OAUTH_CLIENT_ID"])
        self.assertEqual(config.google_client_secret, ENV["GOOGLE_OAUTH_CLIENT_SECRET"])
        self.assertEqual(config.google_refresh_token, ENV["GOOGLE_OAUTH_REFRESH_TOKEN"])
        self.assertEqual(config.service_role_key, "service-synthetic")
        self.assertEqual(config.db_host, "aws-1-eu-west-3.pooler.supabase.com")
        self.assertEqual(config.db_user, "postgres.rzghbvmszbjlqkdjzpxc")
        self.assertEqual(config.db_port, 5432)
        self.assertEqual(config.retention, 8)
        self.assertEqual(config.folder_name, "Sauvegardes test")
        self.assertEqual(config.folder_id, "folder-1")
        self.assertEqual(config.github_run_url,
                         "https://github.com/rdzoagbe/dzoft/actions/runs/123")
        for value in config.secret_values():
            self.assertEqual(value, value.strip())

    def test_whitespace_only_secret_counts_as_missing(self):
        env = dict(ENV, GOOGLE_OAUTH_REFRESH_TOKEN="  \n\t ")
        self.assertEqual(auto.missing_secrets(env), ["GOOGLE_OAUTH_REFRESH_TOKEN"])
        with self.assertRaises(auto.AutomatedBackupError) as ctx:
            auto.config_from_env(env)
        self.assertIn("GOOGLE_OAUTH_REFRESH_TOKEN", str(ctx.exception))

    def test_check_config_accepts_padded_secrets(self):
        import contextlib
        import io
        import os
        from unittest import mock
        padded = {name: " " + value + "\n" for name, value in ENV.items()}
        padded["SUPABASE_SERVICE_ROLE_KEY"] = "   "
        out = io.StringIO()
        with mock.patch.dict(os.environ, padded, clear=True):
            with contextlib.redirect_stdout(out):
                self.assertEqual(auto.main(["--check-config"]), 0)
        text = out.getvalue()
        self.assertIn("Configuration OK", text)
        self.assertIn("SUPABASE_SERVICE_ROLE_KEY: absent", text)
        for value in ENV.values():
            self.assertNotIn(value, text)

    def test_short_passphrase_and_bad_target_rejected(self):
        with self.assertRaises(auto.AutomatedBackupError):
            auto.config_from_env(dict(ENV, DZOFT_BACKUP_PASSPHRASE="too-short"))
        with self.assertRaises(backup.BackupError):
            auto.config_from_env(dict(ENV, SUPABASE_DB_HOST="evil.example.test"))
        with self.assertRaises(backup.BackupError):
            auto.config_from_env(dict(ENV, SUPABASE_DB_PORT="6543"))

    def test_scrub_removes_secret_values(self):
        config = auto.config_from_env(dict(ENV))
        text = auto.scrub("failed with " + PASS + " and refresh-synthetic", config)
        self.assertNotIn(PASS, text)
        self.assertNotIn("refresh-synthetic", text)

    def test_passphrase_env_requires_explicit_flag(self):
        import os
        os.environ["DZOFT_TEST_PASSPHRASE"] = PASS
        try:
            self.assertEqual(backup.passphrase_from_env("DZOFT_TEST_PASSPHRASE", confirm=True), PASS)
            with self.assertRaises(backup.BackupError):
                backup.passphrase_from_env("DZOFT_TEST_MISSING", confirm=True)
            with self.assertRaises(backup.BackupError):
                backup.passphrase_from_env("lowercase", confirm=True)
        finally:
            del os.environ["DZOFT_TEST_PASSPHRASE"]


class DriveTests(unittest.TestCase):
    def config(self, **extra):
        return auto.config_from_env(dict(ENV, **extra))

    def test_full_run_uploads_verifies_retains_and_records(self):
        old = [("dzoft-auto-2026%02d01-031700Z.dzoftbak" % m,
                "2026-%02d-01T03:17:00.000Z" % m) for m in range(1, 10)]
        old += [("dzoft-auto-2026%02d01-031700Z.dzoftauth" % m,
                 "2026-%02d-01T03:17:00.000Z" % m) for m in range(1, 10)]
        old += [("dzoft-sauvegarde-manuelle.dzoftbak", "2025-01-01T00:00:00.000Z"),
                ("notes.txt", "2025-01-01T00:00:00.000Z")]
        fake = FakeDrive(existing=old)
        config = self.config(SUPABASE_SERVICE_ROLE_KEY="service-synthetic")
        built = fake_archives()
        auto.run(config, drive=auto.DriveClient(config, http=fake),
                 build_fn=lambda cfg, workdir: built, http=fake)
        names = sorted(f["name"] for f in fake.files.values())
        # 9 old + 1 new of each type -> keep 8 each; manual/other untouched.
        self.assertEqual(sum(n.endswith(".dzoftbak") and n.startswith("dzoft-auto-") for n in names), 8)
        self.assertEqual(sum(n.endswith(".dzoftauth") for n in names), 8)
        self.assertIn("dzoft-sauvegarde-manuelle.dzoftbak", names)
        self.assertIn("notes.txt", names)
        self.assertIn(built.backup_name, names)
        self.assertEqual(len(fake.deleted), 4)
        self.assertEqual(fake.rpc[0]["p_status"], "success")
        self.assertEqual(fake.rpc[0]["p_storage_files"], 1)
        self.assertNotIn(PASS, json.dumps(fake.rpc))

    def test_failed_verification_never_deletes_old_backups(self):
        old = [("dzoft-auto-2026%02d01-031700Z.dzoftbak" % m,
                "2026-%02d-01T03:17:00.000Z" % m) for m in range(1, 12)]
        fake = FakeDrive(existing=old, corrupt_download=True)
        config = self.config()
        with self.assertRaises(auto.AutomatedBackupError):
            auto.run(config, drive=auto.DriveClient(config, http=fake),
                     build_fn=lambda cfg, workdir: fake_archives(), http=fake)
        # Only the unverified new upload is removed (so it cannot consume a
        # retention slot); every older backup stays, retention never runs.
        self.assertEqual(fake.deleted, ["dzoft-auto-20261231-031700Z.dzoftbak"])
        names = {f["name"] for f in fake.files.values()}
        for name, _ in old:
            self.assertIn(name, names)

    def test_retention_candidates_only_automated_names(self):
        files = [{"id": str(i), "name": "dzoft-auto-202601%02d-031700Z.dzoftbak" % i,
                  "createdTime": "2026-01-%02dT03:17:00Z" % i} for i in range(1, 12)]
        files.append({"id": "x", "name": "dzoft-auto-20260101-031700Z.dzoftbak.evil",
                      "createdTime": "2025-01-01T00:00:00Z"})
        doomed = auto.retention_candidates(files, 8)
        self.assertEqual(len(doomed), 3)
        self.assertNotIn("x", [d["id"] for d in doomed])

    def test_record_status_skips_without_service_role(self):
        config = self.config()
        self.assertFalse(auto.record_status(config, "failure", "boom", http=FakeDrive()))


class OAuthSetupTests(unittest.TestCase):
    def test_auth_url_is_drive_file_offline_pkce(self):
        verifier, challenge = oauth_setup.pkce_pair()
        url = oauth_setup.build_auth_url(
            "123-abc.apps.googleusercontent.com", "http://127.0.0.1:9999/",
            "state-1", challenge)
        query = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
        self.assertEqual(query["scope"], ["https://www.googleapis.com/auth/drive.file"])
        self.assertEqual(query["access_type"], ["offline"])
        self.assertEqual(query["prompt"], ["consent"])
        self.assertEqual(query["code_challenge_method"], ["S256"])
        self.assertNotIn(verifier, url)


class WiringTests(unittest.TestCase):
    def read(self, rel):
        return (ROOT / rel).read_text(encoding="utf-8")

    def test_workflow_schedule_dispatch_main_only_no_artifacts(self):
        wf = self.read(".github/workflows/automated-drive-backup.yml")
        self.assertIn('cron: "17 3 * * 0"', wf)
        self.assertIn("workflow_dispatch", wf)
        self.assertNotIn("pull_request", wf)
        self.assertIn("github.ref == 'refs/heads/main'", wf)
        self.assertIn("contents: read", wf)
        self.assertIn("issues: write", wf)
        self.assertIn("concurrency:", wf)
        self.assertIn("timeout-minutes: 60", wf)
        self.assertNotIn("upload-artifact", wf)
        for secret in auto.REQUIRED_SECRETS:
            self.assertIn("secrets." + secret, wf)

    def test_migration_owner_status_and_service_role_record(self):
        sql = self.read("supabase/migrations/20261231120000_automated_backup_runs.sql")
        self.assertIn("private.automated_backup_runs", sql)
        self.assertIn("public.owner_automated_backup_status()", sql)
        self.assertIn("public.is_owner()", sql)
        self.assertIn("to service_role", sql)
        self.assertIn("owner_push_enqueue", sql)
        self.assertIn("interval '10 days'", sql)
        self.assertIn("revoke all on function public.record_automated_backup_run", sql)
        self.assertIn("from public, anon, authenticated;", sql)

    def test_settings_ui_and_docs_wired(self):
        html = self.read("admin/index.html")
        js = self.read("admin/backup.js")
        docs = self.read("docs/automated-drive-backup.md")
        self.assertIn('id="automated-backup-status"', html)
        self.assertIn("Sauvegarde récupérable : vérifiée le 31 décembre 2026", html)
        self.assertNotIn("Sauvegarde complète, depuis votre ordinateur Windows", html)
        self.assertIn("owner_automated_backup_status", js)
        self.assertIn("nextAutomatedRun", js)
        for needle in ("In production", "7 days", "drive.file",
                       "GOOGLE_OAUTH_REFRESH_TOKEN", "Restore test plan",
                       "keep the newest 8"):
            self.assertIn(needle, docs)

    def test_backup_tool_tests_cover_automated(self):
        wf = self.read(".github/workflows/backup-tool-tests.yml")
        for needle in ("tools/automated_drive_backup.py",
                       "tools/google_drive_oauth_setup.py",
                       "tests/test_automated_drive_backup.py",
                       ".github/workflows/automated-drive-backup.yml"):
            self.assertIn(needle, wf)


if __name__ == "__main__":
    unittest.main()

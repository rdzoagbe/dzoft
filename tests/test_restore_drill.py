import io
import json
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import automated_drive_backup as automated  # noqa: E402
import backup_dzoft as backup  # noqa: E402
import backup_dzoft_auth as auth_backup  # noqa: E402
import restore_drill as drill  # noqa: E402

PASS = "correct horse battery staple drill"


def make_pair(storage_status="exported"):
    members = {
        "database/schema.sql": b"create table public.t(id int);",
        "database/data.sql": b"insert into public.t values (1);",
        "database/roles.sql": b"-- roles",
        "storage/remote-listing.txt": b"a.pdf",
    }
    files = 0
    if storage_status == "exported":
        members["storage/client-files/a.pdf"] = b"%PDF-fake"
        files = 1
    plain = backup.build_zip(members, backup.PROJECT_REF,
                             {"bucket": backup.BUCKET,
                              "status": storage_status,
                              "files": files})
    bak = backup.seal(plain, PASS)
    inventory = {"format": auth_backup.FORMAT,
                 "source_project_ref": backup.PROJECT_REF,
                 "captured_at_utc": "2026-12-31T00:00:00Z",
                 "active_user_count": 1,
                 "accounts": [{"source_user_id": "00000000-0000-4000-8000-000000000001",
                               "email": "owner@example.invalid",
                               "email_confirmed": True, "owner_claim": True,
                               "providers": ["email"],
                               "verified_factor_types": [],
                               "registered_passkeys": 0, "client_refs": 0,
                               "lead_refs": 0,
                               "notification_settings_refs": 0}]}
    auth = auth_backup.seal_inventory(json.dumps(inventory).encode(), PASS)
    return bak, auth


class FakeDrive:
    def __init__(self, bak, auth):
        self.files = [
            {"id": "1", "name": "dzoft-auto-20261230-010101Z.dzoftbak"},
            {"id": "2", "name": "dzoft-auto-20261231-185350Z.dzoftbak"},
            {"id": "3", "name": "dzoft-auto-20261231-185350Z.dzoftauth"},
            {"id": "4", "name": "manual.dzoftbak"},
        ]
        self.blobs = {"2": bak, "3": auth}

    def _json(self, method, url, obj=None, ok=(200,)):
        self.last_url = url
        return {"files": [{"id": "folder1", "name": "x"}]}

    def list_folder_files(self, folder_id):
        return self.files

    def download(self, file_id):
        return self.blobs[file_id]


class RestoreDrillTests(unittest.TestCase):
    def config(self):
        return drill.config_from_env({
            "DZOFT_BACKUP_PASSPHRASE": PASS,
            "GOOGLE_OAUTH_CLIENT_ID": "id",
            "GOOGLE_OAUTH_CLIENT_SECRET": "secret",
            "GOOGLE_OAUTH_REFRESH_TOKEN": "refresh"})

    def test_newest_complete_pair(self):
        stamp, bak, auth = drill.newest_pair(FakeDrive(b"", b"").files)
        self.assertEqual(stamp, "20261231-185350Z")
        self.assertEqual((bak["id"], auth["id"]), ("2", "3"))

    def test_find_folder_url_host_and_path(self):
        # Regression (drill run #2): drive_url("files", ...) built host
        # www.googleapis.comfiles -> DNS "Name or service not known".
        fake = FakeDrive(b"", b"")
        self.assertEqual(
            drill.find_folder_id(fake, self.config()), "folder1")
        self.assertTrue(fake.last_url.startswith(
            "https://www.googleapis.com/drive/v3/files?"), fake.last_url)

    def test_missing_secret_names_only(self):
        with self.assertRaises(drill.DrillError) as ctx:
            drill.config_from_env({})
        self.assertIn("GOOGLE_OAUTH_REFRESH_TOKEN", str(ctx.exception))

    def test_refuses_non_local_host(self):
        with self.assertRaises(drill.DrillError):
            drill.pg_env({"PGHOST": "aws-1-eu-west-3.pooler.supabase.com"})

    def test_pg_env_strips_inherited_overrides(self):
        out = drill.pg_env({
            "PGHOST": "127.0.0.1",
            "PGHOSTADDR": "203.0.113.10",
            "PGSERVICE": "production",
            "PGSERVICEFILE": "/tmp/pg_service.conf",
            "PGOPTIONS": "-c role=service_role",
            "PGPASSFILE": "/tmp/.pgpass",
            "PGSSLMODE": "require",
            "DZOFT_BACKUP_PASSPHRASE": PASS,
            "PATH": "/usr/bin",
        })
        self.assertEqual(out["PGHOST"], "127.0.0.1")
        for name in ("PGHOSTADDR", "PGSERVICE", "PGOPTIONS", "PGSSLMODE",
                     "DZOFT_BACKUP_PASSPHRASE"):
            self.assertNotIn(name, out)
        self.assertNotEqual(out["PGSERVICEFILE"], "/tmp/pg_service.conf")
        self.assertNotEqual(out["PGPASSFILE"], "/tmp/.pgpass")
        self.assertEqual(out["PATH"], "/usr/bin")

    def test_sanitizes_copy_error_data(self):
        err = b'psql: ERROR: duplicate key "client@example.com" value \'secret-row\'\nCONTEXT: COPY t, line 1: "x"'
        out = drill.sanitize_psql_error(err, self.config())
        self.assertEqual(
            out, "duplicate key / unique constraint violation "
                 "(details redacted).")
        self.assertNotIn("client@example.com", out)
        self.assertNotIn("secret-row", out)
        self.assertNotIn("CONTEXT", out)

    def test_sanitizes_multiline_and_embedded_quote_errors(self):
        # A quoted value containing a newline leaves the opening quote
        # unmatched on its first line; embedded quotes likewise expose
        # the text between matched pairs under regex redaction.
        cases = [
            b'psql: ERROR: invalid input syntax for type integer: '
            b'"customer@example.invalid\nsecond-line"',
            b'psql: ERROR: invalid input syntax for type integer: '
            b'"a"b customer@example.invalid c"d"',
            b"psql: ERROR: duplicate key value violates unique constraint "
            b'"t_pkey"\nDETAIL: Key (email)=(customer@example.invalid) '
            b"already exists.",
        ]
        for err in cases:
            out = drill.sanitize_psql_error(err, self.config())
            self.assertNotIn("customer@example.invalid", out)
            self.assertNotIn("second-line", out)
            self.assertTrue(out.endswith("(details redacted)."), out)

    def test_full_drill_fake_psql(self):
        bak, auth = make_pair()
        calls = []

        def runner(argv, **kwargs):
            calls.append(argv)
            if "-c" in argv:
                return SimpleNamespace(returncode=0, stderr=b"",
                                       stdout=b"public.t=1\n")
            return SimpleNamespace(returncode=0, stderr=b"", stdout=b"")

        out = io.StringIO()
        old = sys.stdout
        sys.stdout = out
        try:
            stamp = drill.drill(self.config(), drive=FakeDrive(bak, auth),
                                env={"PGHOST": "127.0.0.1"}, runner=runner)
        finally:
            sys.stdout = old
        self.assertEqual(stamp, "20261231-185350Z")
        text = out.getvalue()
        self.assertIn("Schema restore: PASS", text)
        self.assertIn("Table count: public.t=1", text)
        self.assertNotIn("owner@example.invalid", text)
        self.assertNotIn(PASS, text)
        self.assertIn("database-stage restore drill", text)
        self.assertEqual(len(calls), 3)

    def run_drill(self, storage_status):
        bak, auth = make_pair(storage_status)

        def runner(argv, **kwargs):
            if "-c" in argv:
                return SimpleNamespace(returncode=0, stderr=b"",
                                       stdout=b"public.t=1\n")
            return SimpleNamespace(returncode=0, stderr=b"", stdout=b"")

        out = io.StringIO()
        old = sys.stdout
        sys.stdout = out
        try:
            stamp = drill.drill(self.config(), drive=FakeDrive(bak, auth),
                                env={"PGHOST": "127.0.0.1"}, runner=runner)
        finally:
            sys.stdout = old
        return stamp, out.getvalue()

    def test_verified_empty_storage_accepted(self):
        stamp, text = self.run_drill("verified_empty_by_cli")
        self.assertEqual(stamp, "20261231-185350Z")
        self.assertIn("Storage objects in archive: 0", text)
        self.assertIn("Schema restore: PASS", text)

    def test_skipped_storage_rejected(self):
        with self.assertRaises(drill.DrillError):
            self.run_drill("skipped_by_operator")


if __name__ == "__main__":
    unittest.main()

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


def make_pair():
    members = {
        "database/schema.sql": b"create table public.t(id int);",
        "database/data.sql": b"insert into public.t values (1);",
        "database/roles.sql": b"-- roles",
        "storage/client-files/a.pdf": b"%PDF-fake",
        "storage/remote-listing.txt": b"a.pdf",
    }
    plain = backup.build_zip(members, backup.PROJECT_REF,
                             {"bucket": backup.BUCKET, "status": "exported",
                              "files": 1})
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

    def test_missing_secret_names_only(self):
        with self.assertRaises(drill.DrillError) as ctx:
            drill.config_from_env({})
        self.assertIn("GOOGLE_OAUTH_REFRESH_TOKEN", str(ctx.exception))

    def test_refuses_non_local_host(self):
        with self.assertRaises(drill.DrillError):
            drill.pg_env({"PGHOST": "aws-1-eu-west-3.pooler.supabase.com"})

    def test_sanitizes_copy_error_data(self):
        err = b'psql: ERROR: duplicate key "client@example.com" value \'secret-row\'\nCONTEXT: COPY t, line 1: "x"'
        out = drill.sanitize_psql_error(err, self.config())
        self.assertNotIn("client@example.com", out)
        self.assertNotIn("secret-row", out)
        self.assertNotIn("CONTEXT", out)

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
        self.assertEqual(len(calls), 3)


if __name__ == "__main__":
    unittest.main()

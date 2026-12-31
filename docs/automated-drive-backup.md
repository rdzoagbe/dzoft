# DZOFT automated weekly encrypted backup to Google Drive

Every **Sunday at 03:17 UTC**, GitHub Actions builds the full DZOFT backup,
encrypts it, and uploads it to your Google Drive. Nothing is stored on your
laptop and nothing needs to be running at home.

Per run, two encrypted files land in the Drive folder
**« DZOFT – Sauvegardes automatiques »**:

| File | Contents |
| --- | --- |
| `dzoft-auto-<UTC stamp>.dzoftbak` | Database schema/data/roles (public + private) **and** every `client-files` Storage object (archived PDFs), count-verified against SQL before and after download |
| `dzoft-auto-<UTC stamp>.dzoftauth` | Auth recovery ledger: user IDs, e-mails, provider/factor types, reference counts. **No** passwords, hashes, MFA secrets, passkeys or tokens |

Both are sealed with AES-256-GCM (scrypt-derived key) **before** upload, with
the passphrase from your password manager. Google only ever stores ciphertext.
After upload, the job re-downloads both files, checks size/checksum/SHA-256 and
decrypt-verifies them on the runner. **Retention (keep the newest 8 of each
type) runs only after both verifications pass** — a failed run deletes nothing.
Manual backups and any other files in the folder are never touched.

Status shows in **Paramètres › Sauvegardes et données › Sauvegarde automatique**
(last success, last failure, next run, stale warning after 10 days) once the
migration below is applied. Failures also open/update a GitHub issue titled
“DZOFT automated backup failed” (closed automatically by the next success) and,
once the migration is applied, enqueue an owner push notification.

> **Honest status:** until the isolated restore drill (#72) passes, the banner
> stays **« Sauvegarde récupérable : non vérifiée »**. An encrypted file in Drive
> is not yet a proven restore. See “Restore test plan” below.

## One-time setup (Oheneba, ~20 minutes)

You will create 7 GitHub Actions secrets. **Never paste any of these values
into chat, e-mail, an issue or a file in the repo.** Type/paste each one
directly into GitHub: repo `rdzoagbe/dzoft` → **Settings → Secrets and
variables → Actions → New repository secret**. Surrounding whitespace picked
up while pasting is trimmed by the backup script before use (so keep the
passphrase in your password manager without leading/trailing spaces).

| Secret | Where it comes from |
| --- | --- |
| `DZOFT_BACKUP_PASSPHRASE` | New unique passphrase, ≥16 characters (aim 24+), generated and stored in your password manager. This is the only key to every automated backup: lose it and the files are unreadable. |
| `SUPABASE_ACCESS_TOKEN` | Supabase dashboard → account menu → **Access Tokens** → generate (name it `dzoft-automated-backup`). |
| `SUPABASE_DB_PASSWORD` | The RD-Clients database password (Supabase → project **RD-Clients** `rzghbvmszbjlqkdjzpxc` → Settings → Database). If you reset it, update this secret the same day. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → RD-Clients → Settings → API → `service_role` key. Optional but recommended: it lets the job record success/failure for the Settings status + push alert. It is powerful — see “Security trade-offs”. |
| `GOOGLE_OAUTH_CLIENT_ID` | Google Cloud, step 2 below (Desktop app client). |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Same Desktop client. Unlike the browser backup, this one **is** a secret. |
| `GOOGLE_OAUTH_REFRESH_TOKEN` | Minted locally by `tools/google_drive_oauth_setup.py`, step 3 below. |

Optional repository **variables** (not secrets) override defaults:
`SUPABASE_DB_HOST` (default `aws-1-eu-west-3.pooler.supabase.com`),
`SUPABASE_DB_USER` (default `postgres.rzghbvmszbjlqkdjzpxc`),
`SUPABASE_DB_PORT` (default `5432`, session pooler — never the transaction
pooler), `GOOGLE_DRIVE_FOLDER_NAME` (default above).

### 1. Google Cloud: publish the app first

A service account cannot use your personal Drive quota, so this uses OAuth as
you, with the narrow **`drive.file`** scope (the app only sees files it creates
itself — which is why the folder must be created by the job, not by hand: a
hand-made folder is invisible to `drive.file`).

1. <https://console.cloud.google.com/> with the Google account that owns the
   5 TB Drive → select/create the `DZOFT Sauvegardes` project → enable the
   **Google Drive API**.
2. **Google Auth Platform / OAuth consent screen**: External audience, app name
   `DZOFT`, scope `https://www.googleapis.com/auth/drive.file`.
3. **Publish the app: Audience → Publish app → “In production”.** This is the
   step people miss: while the app is in **“Testing”**, refresh tokens expire
   after **7 days** and the weekly backup would silently die. (The manual
   browser backup in `docs/google-drive-backup.md` can stay in Testing because
   it re-asks you each time; the unattended job cannot.) Google may show an
   “unverified app” warning for your own account — that is expected; you are
   the only user.
4. **Clients → Create client → Application type: Desktop app** → name
   `DZOFT automated backup`. Copy the client ID and client secret into the two
   GitHub secrets above.

### 2. Mint the refresh token on your computer

```text
python tools/google_drive_oauth_setup.py
```

It prompts for the Desktop client ID/secret (secret not echoed), opens Google
sign-in (loopback + PKCE, `drive.file` only), then shows the refresh token
**once, in that terminal only**. Paste it straight into the GitHub secret
`GOOGLE_OAUTH_REFRESH_TOKEN`, then clear the terminal. Do not keep it in a file.

### 3. Apply the status migration (held until approved)

`supabase/migrations/20261231120000_automated_backup_runs.sql` adds
`private.automated_backup_runs`, the service-role-only
`record_automated_backup_run(...)` and the owner-only
`owner_automated_backup_status()`. It is additive and contains no backup data.
Like the other held migrations it is **not applied automatically**: apply it
only with the restore-drill go-ahead. Before that, the backup still runs and
the GitHub issue alert still works; Settings shows “pas encore activée” and
status recording is skipped with a warning.

### 4. First run + verify

GitHub → **Actions → “DZOFT automated encrypted Drive backup” → Run workflow**
(branch `main`). Then check: the run is green, the Drive folder contains the
`.dzoftbak` + `.dzoftauth` pair, and Settings shows the success (after step 3).
If a secret is missing, the job fails immediately listing only the missing
**names**.

## Security trade-offs (public repo)

- The workflow runs **only** on schedule / manual dispatch and the job is
  pinned to `refs/heads/main`. Pull requests — including forks — never run it
  and never see secrets. Workflow `permissions` are `contents: read` +
  `issues: write` (alert issue only). No backup artifact is uploaded to GitHub.
- Anyone who can push to `main` or edit the workflow could exfiltrate the
  secrets on the next run. Protect `main` (branch protection / required
  review) accordingly; treat workflow changes like credential changes.
- `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS. It is only used to call one RPC,
  but GitHub cannot scope it further. If you prefer not to store it, omit it:
  backups + issue alerts still work, Settings status/push stay off. A future
  hardening is an Edge Function guarded by a dedicated backup secret instead.
- Plaintext exists briefly on the ephemeral GitHub runner (SQL dump + Storage
  PDFs in memory/temp) before encryption, exactly like the manual tool on an
  encrypted disk. The runner is destroyed after the job.
- Rotation/revoke: change the passphrase in your password manager + GitHub
  secret (old files still need the old passphrase — keep both until retention
  rolls past them); revoke the Supabase access token / reset the DB password /
  revoke Google third-party access, then re-mint and update the secrets.
- Space/cost: 8 pairs of small encrypted archives on a 5 TB Drive; GitHub
  Actions minutes are the only recurring cost (a few minutes weekly).

## Restore drill (ephemeral, GitHub Actions)

Actions → **“DZOFT ephemeral restore drill” → Run workflow** (branch `main`
only). It downloads the newest complete pair from Drive, decrypts and
verifies both archives, restores schema+data into an ephemeral Supabase
Postgres service container, and prints only table counts and hashes.
Decrypted data never leaves the runner; the container is destroyed with
the job. `roles.sql` is hash-verified but not applied (it can create LOGIN
roles; the Supabase image already provides the platform roles). The
service image is pinned to an exact published tag
(`supabase/postgres:17.12.0.013`); Supabase does not publish a bare
`supabase/postgres:17` tag, so keep the full version when updating it.

> **Partial drill — database stage only.** A green run proves the newest
> pair decrypts/verifies and its schema+data restore into a throwaway
> Postgres. It does **not** restore Storage objects, re-associate Auth
> accounts, or test login/authorization, so it is not by itself the
> end-to-end isolated-restore evidence for #72. Keep the
> « Sauvegarde récupérable : non vérifiée » banner until those remaining
> recovery checks in the restore test plan below also pass; record the
> drill's date/run URL in the drill notes as database-stage evidence.

## Restore test plan (isolated — never production)

1. Download the newest `.dzoftbak` + `.dzoftauth` pair from Drive to an
   encrypted folder outside any Git repo.
2. Verify without extracting:
   `python tools/backup_dzoft.py verify <file>.dzoftbak` and
   `python tools/backup_dzoft_auth.py verify <file>.dzoftauth`
   (passphrase from your password manager).
3. Extract to an empty isolated folder (`backup_dzoft.py extract …`) and
   restore schema/data/roles into a throwaway local/branch Supabase or local
   Postgres — never RD-Clients. Re-upload Storage PDFs to the isolated
   project's `client-files` bucket and spot-check counts vs the manifest.
4. Re-provision Auth users from the ledger (new credentials/re-enrollment;
   the ledger maps old IDs/e-mails to client/lead references), re-link, and
   run the app smoke checks (sign-in, quotes, invoices, PDFs).
5. Record date, file stamps, counts and outcome in the restore-drill notes
   (#72). Only then may the « non vérifiée » banner come down. Repeat at
   least quarterly and after any passphrase/secret rotation.

## Failure playbook

- **Missing secret**: job log names it; add it, re-run manually.
- **Google `invalid_grant`**: app left in Testing (7-day expiry), access
  revoked, or client secret rotated → publish to production, re-mint token.
- **Supabase auth/DB errors**: access token revoked or DB password changed →
  update the matching secret. Storage count mismatch fails closed by design;
  retry once, then investigate — never bypass the count check.
- **Status not updating**: migration not applied yet, or
  `SUPABASE_SERVICE_ROLE_KEY` absent/wrong (warning in the log).

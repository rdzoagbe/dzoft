# Brand Kit BK4 — rights/consent, export, expiry reminders

30 December 2026. Implements BK4 of the approved brand-kit design, plus the
Phase 5 safe text items. Owner go-ahead given 30 Dec to process the repo
checkout (the previous pass stopped at an execution-risk check).

## Rights & consent enforcement

- Pure logic `assets/brand-kit-bk4.js`: per-asset rights
  `{use: allowed|internal|unknown, consent: yes|no|na|unknown,
  expiresAt, note}` (licence/holder/scope).
- Templates (`assets/brand-kit-bk3.js`) only use assets whose rights allow
  marketing use: **internal-only, expired, and photos without confirmed
  people-consent (or “no people”) are excluded**, the next usable logo
  variant is picked, and a rights question is added to the draft.
  Unknown usage stays usable with a warning question, so legacy kits keep
  working while the owner records the position.
- UI: Dossier › Marque & assets › « Droits & export » — per current file:
  marketing use, people consent (photos), rights expiry, licence note;
  « Enregistrer les droits ». Owner-managed only; the client espace never
  edits rights.
- Persistence degrades safely: device cache always; BK4 columns when the
  BK4 migration is applied (31 Dec 2026); otherwise JSON in the BK1 `rights` text column
  with `consent` mirrored to its boolean. No page breaks pre-migration.

## Expiry reminders

Expired rights and expiries within 30 days show as an alert at the top of
« Droits & export » (expired first). Archived versions never nag. There is
no e-mail/push reminder: the kit is only loaded per dossier, so a global
Aujourd'hui item would need all kits loaded — deliberately not faked.

## Kit export

« Exporter le kit (.zip) » downloads a stored (uncompressed) ZIP built
locally, no dependency: `kit.json` (identity, colours, fonts by name,
socials, texts, every asset with rights/provenance/used-in and
`usableInMarketing`), `README.txt` (FR/EN), and the current logo/photo
files under `assets/`. Archived versions are listed, not copied. A file
that cannot be retrieved is named in the README and the status line —
the export still downloads, never silently partial.

## Migration — applied 31 Dec 2026

`supabase/migrations/20261230090000_brand_kit_bk4.sql` adds
`marketing_use`, `rights_expires_at`, `rights_detail` to `brand_assets`
(additive; existing owner RLS covers writes). Apply after the restore
drill (#72), with BK1–BK3 — done 31 Dec 2026.

## Phase 5 safe text items (same PR)

- Stale Revolut instruction removed from suivi care help + toast: the
  maintenance invoice now says complete its number and, if needed, its
  payment link. (Revolut as a payment link elsewhere is untouched.)
- « Suivi mensuel » → « Maintenance » display labels: suivi heading/button/
  confirm/toast, project money tab + fold, quote preset + payment terms,
  brief analyser, public estimate, espace headings, Aujourd'hui billing
  item, public FR/EN pages. **Stored strings unchanged** (`Suivi mensuel ·
  <mois>` invoice names, `Facture suivi mensuel` kind, catalogue line
  label/ids, CGV article 12) — display-map only, per the Phase 5 design.

## Manual test

1. Dossier › Marque: set a logo to « Interne seulement », save, compose a
   flyer — logo excluded (or next variant used), rights question shown.
2. Photo without consent: excluded; set « Pas de personnes », save,
   recompose — photo used again.
3. Set an expiry date within 30 days: reminder banner appears; past date:
   asset excluded from templates.
4. Export the kit: ZIP contains kit.json, README, current files.
5. Projet › Argent › Maintenance tab; « + Facture de maintenance » confirm
   and toast mention number/payment link, never Revolut creation.

# Phase 3 — one dossier + shell + Brand Kit BK1 (29 Dec 2026)

Approved plan, step 3 (+ BK1). Pure logic: `assets/phase3-shell.js`;
admin UI: `admin/dossier-brandkit.js`; kit storage: `admin/brand-kit-store.js`;
tests: `tests/phase3-dossier-brandkit.test.cjs`.

## What changed

- **Client dossier hub** (`#/dossier/<client-id>[/<tab>]`, opened from Clients,
  the client card and global search): Aperçu (next action + counts),
  Demandes / Devis / Projets / Documents / Messages / Fidélité /
  **Marque & assets**. Aggregation is read-only over existing rows: records
  match by `client_id`, or — for unconverted demandes — by e-mail or exact
  company name. Nothing is re-pointed or rewritten.
- **Aujourd'hui inbox** on the dashboard: demandes, unread messages, quotes
  awaiting/chase/expired, payments due/reported, project deadlines, care
  billing and YourLoyalty attention (existing `yourloyalty-summary`), ranked
  by overdue days, then amount, then age. Every line opens the right place.
  The existing « À faire » list stays below it (full breadth, unchanged rules).
- **Admin nav 5 + Plus**: Aujourd'hui, Dossiers, Devis, Projets, Messages;
  Plus = Marketing, Fidélité, Comptabilité, Catalogue, Paramètres, Corbeille.
  Same shape in the quote/project editor sidebar and the installed-app menu.
  Phone bar: the five primary entries + Plus (opens everything).
  All old addresses keep working (`#/demandes`, `#/dossiers`, `#/factures`…).
- **Client espace 4 + Paiements**: Accueil, Mon projet, Paiements, Messages,
  Mon compte; Plus keeps Demandes, Mes devis, Environnement, Documents,
  **Ma marque**, Ma fidélité. Paiements is visible on the phone bar and lists
  every invoice/deposit/payment link across projects (existing payment blocks).
- **Brand Kit BK1** (dossier tab + espace « Ma marque »): identity, logo
  variants + photos (magic-byte validation like YourLoyalty: PNG/JPG/WebP/SVG,
  logo ≤ 2 MB, photo ≤ 10 MB, scripted SVG refused), colours, fonts
  **name-only**, socials, texts, completeness meter (x/10). The quote editor
  left rail shows the kit summary (company, logo on file, colour swatches,
  completeness, brief context) with a link to the tab. Clients upload their
  own assets from their espace (account required; secret-link guests are told
  to sign in or use Messages). Cancel/Back paths on every form. FR/EN parity.

## Storage & migration (applied 31 Dec 2026)

`supabase/migrations/20261229190000_brand_kit.sql` — additive only:
`brand_kits` (one per client) + `brand_assets`, owner RLS, client access only
through `my_brand_kit` / `save_brand_kit` / `register_brand_asset` RPCs that
resolve the client from the session. Bytes live in the private `client-files`
bucket under `u/<uid>/brand/<client>/<asset>.<ext>` (existing own-or-owner
rules). **Roland applies it after the restore drill (#72), like Phase 1/2.**

Before the migration, pages work in a labelled fallback: the kit is kept on
the device (`localStorage`), uploads still land in the bucket, and a client
upload still notifies Roland via the existing `log_client_upload`. Nothing
pretends to be saved server-side.

## Deliberately not in BK1

GitHub import + versioning/used-in (BK2), flyer templates / prompt-to-draft /
YourLoyalty logo bridge (BK3), rights enforcement + kit export (BK4).
Fidélité tab matches a shop by owner e-mail/company when the summary is
loaded; the durable client↔shop link is Phase 5.

Local verification (29 Dec 2026): unit 578 pass, routes 18 pass,
Playwright 316 pass / 20 skipped (desktop+mobile).

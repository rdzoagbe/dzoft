# Brand Kit BK2 — GitHub import + versioning (29 Dec 2026)

Approved decisions: public GitHub repos first (no token), client espace
upload stays, fonts name-only, YourLoyalty auto-pull later (BK3).

## How it works
- Dossier client › Marque & assets › « Importer depuis GitHub ». The repo
  is prefilled from a quote's `github_repo` when present, or pasted as
  `owner/repo` / GitHub URL.
- The admin page calls the public GitHub API unauthenticated from the
  browser (no edge function, no token to leak): repo + branch + recursive
  tree (3 API calls), then at most 20 raw file fetches, each ≤2 MB.
  Unauthenticated limit is 60 API requests/hour per IP, so roughly 20
  scans/hour; the UI says so and surfaces the reset time on a 403.
- Candidates: logo/favicon/apple-touch-icon files, manifest
  name/theme/background colours + icons, package.json name/description,
  CSS variables (`--primary/--brand/--accent/…`), README heading/image,
  `og:image`/theme-color/icon in index.html, plus a canvas dominant-colour
  candidate from the first raster logo.
- Review screen only: preview, source path, variant picker, tick to
  import, Cancel/Back imports nothing. Import copies bytes into the
  private `client-files` bucket via the BK1 store (never hotlinked) with
  provenance `{source:'github', repo, path, sha, date}`; name/description/
  colour ticks are applied to the kit and saved.
- Safety: secret-looking paths (`.env*`, keys, `secrets/`, …) are denied
  before any fetch; no repo code is executed; images are magic-byte
  validated (PNG/JPG/WebP/ICO/SVG); SVG is sanitised (scripts, event
  handlers, foreignObject and external refs stripped, embedded raster
  `data:image` kept) and refused if it cannot be cleaned.
- Versioning: replacing a logo/photo (upload, GitHub import or client
  espace upload) archives the previous version of that kind+variant with
  date/source/provenance; the Marque tab lists the history with Restore.
  Nothing is hard-deleted. `used_in` is a placeholder until BK3.

## Migration
`supabase/migrations/20261229210000_brand_kit_bk2.sql` is additive
(provenance/version/used_in columns, ICO allowed, register RPC archives
the previous version) and was **applied 31 Dec 2026** after the BK1
migration and restore-drill acceptance. Until then provenance/version live in
the device cache (labelled in the UI) and db writes retry without the
BK2 columns, so pre-migration and BK1-only pages keep working. ICO
favicons may be rejected by storage until that migration; the UI says so
and suggests the PNG logo instead.

## Manual test
1. Admin › Dossiers › a client › Marque & assets.
2. Paste a public repo with `public/logo.png` + manifest, « Analyser »:
   candidates appear with previews/paths, nothing saved yet.
3. Tick logo + name + theme colour, « Importer la sélection »: kit shows
   the logo with « importé de GitHub · owner/repo · path · sha ».
4. Import/upload another principal logo: history shows v1 archived,
   v2 current; « Restaurer » on v1 swaps them back.
5. Private repo / bad address / rate limit: clear FR/EN error, no import.
6. Phone width: review rows wrap, no horizontal scroll.

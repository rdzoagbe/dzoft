# Préparer un devis depuis un projet existant — analyse + composition

31 Dec 2026. Built with the recommended defaults: public GitHub only,
site homepage only, AI-video prices « à fixer » each time (no invented
price, no day rate yet), conditions in the quote notes (`data.f.notes`)
with the delay in `data.f.delay`. Nothing is sent; the result is one
private draft linked by `source_quote_id`, sent later through the
existing Relire & envoyer flow.

## Flow (Marketing › « Préparer depuis un projet existant »)

1. Pick a signed/finished project, tick services (new: **Vidéos IA**),
   optionally paste what the client asks in their words.
2. Sources, all on by default, read only on « Analyser le projet »:
   - **Dépôt GitHub public** — BK2 scan (`assets/brand-kit-github.js`,
     secret-path denylist, no code executed) prefilled from
     `quotes.github_repo`, plus recent commit *themes* only (messages
     classified in the browser and discarded, never stored).
   - **Site en ligne** — homepage only, https + public host only
     (localhost/private IPs/credentials refused), 8 s / 400 kB caps.
     Browsers often block this (CORS): then a note says so and the
     other sources still work.
   - **Marque & assets** — identity, baseline, colours, logo variants,
     BK4 rights flags (expired, internal-only, photo without consent).
   - **Historique DZOFT** — signed lines, client/organisation.
3. Facts are shown as ticked chips with provenance; unticking a fact
   removes it from the composed quote and summary.
4. Composed draft preview: title, editable lines (qty/unit/price,
   source chip per line), « Ce devis ne comprend pas », conditions,
   questions, billing-entity warning when person ≠ organisation
   (draft allowed, choice required before sending), automatic payment
   rule (< 500 € 100 %, else 50 %), 30-day validity.
5. « Créer le brouillon » — blocked while prices are « à fixer » unless
   the owner explicitly ticks creating at 0 € to complete before
   sending. Provenance/questions/intent go to the private
   `brief_snapshot` (insert falls back without it if the column is
   absent); client data never carries provenance.

## Composer rules (`assets/quote-composer.js`)

- Deterministic templates. AI-video family = the LIEU EXEMPLE set:
  storyboard, Vidéo 1 histoire 30–45 s, Vidéo 2 lieu connecté
  10–15 s (when two videos / QR intent), génération IA cohérente ×n,
  montage ×n, musique sous licence ×n, déclinaisons 9:16 + 16:9 ×n,
  mention IA and retouches included at 0. Pricing modes: line by
  line, or by time (« Production des deux vidéos », days, prix à
  fixer, rest included).
- Classic services keep Catalogue prices via the existing
  id → label → catalogue fallback; a missing price stays « à fixer »
  with a question, never invented.
- Negations respected: « sans paroles » → no voice-over, exclusion;
  « pas de tournage », « sans musique », « sans sous-titres » likewise.
- Legal flags become questions/conditions: mention IA, loi Évin
  (alcohol terms), real venue/logo consent, music licence, BK4 rights.

## Later (not built)

Private repos (token/OAuth decision), sitemap reading, AI rewrite of
summary/scenes (catalogue-constrained), Dossier › Créer entry point,
AI-video day rate / catalogue ids once Roland sets prices.

Tests: `tests/prepare-from-project.test.cjs` (LIEU EXEMPLE golden case,
negations, SSRF guards, provenance, private snapshot), e2e
« prepare with analysis » in `e2e/synthetic-admin.spec.mjs`.

# Brand Kit BK3 — templates, prompt-to-draft, YourLoyalty bridge

29 December 2026. Implements BK3 of the approved brand-kit design
(`dzoft-brand-kit-design.md` in the workspace): templates prefilled from the
kit, prompt-to-draft, and the YourLoyalty logo/colours bridge once a shop is
linked. BK4 (rights enforcement, kit export, expiry reminders) remains later.

## What shipped

- **Pure logic** `assets/brand-kit-bk3.js` (no network, no writes):
  - Templates: flyer recto, flyer recto-verso, post 1080×1080, story
    1080×1920, carte de visite — each mapped to its Catalogue line.
  - `templateDraft()` prefills name, baseline, headline/offer from the
    prompt, phone, website, address, hours, QR target (booking → website →
    Google → Instagram), socials, colours with contrast-checked ink, fonts,
    logo variant chosen for the background (white logo on dark primary),
    photo, legal line. Only unanswered items become questions.
  - `composePrompt()` runs the deterministic brief analyser (Catalogue
    prices, dedupe, pack absorption, sur-devis flagging, monthly separate),
    drops questions the kit already answers, and composes the brief text
    with kit context. If the analyser prices nothing for a chosen template
    (e.g. « story promo »), the template's Catalogue line is used — never an
    invented price. Example: « flyer -20% rentrée recto verso » → flyer
    recto-verso line 250 €, impression exclue, only the print-format
    question remains when the kit is complete.
  - `bridgeProposal()` compares kit vs matched YourLoyalty shop (name,
    colours, address, hours, owner e-mail, logo), marks same/different/
    one-side-only, and suggests a direction. `autoApply:false` always.
  - `applyBridgeToKit()` applies only owner-ticked fields into the DZOFT
    kit, with provenance. `shopPayload()` is review-only data for the
    shop's own settings — BK3 never writes to YourLoyalty.
- **UI** `admin/brand-kit-bk3-ui.js`, inside Dossier › Marque & assets:
  template picker + one-sentence request → composed preview (styled with
  kit colours), quote lines + fixed total, remaining questions, exclusions,
  copyable brief, link to the quote calculator, discard. Bridge section
  lists tickable fields with kit vs shop values; « Confirmer et appliquer
  au kit » is the only write, plus optional logo import from the shop's
  public logo URL (validated by the same upload checks, provenance
  `yourloyalty`). Cancel/discard everywhere; nothing is sent.
- **Shop brand data**: `yourloyalty-summary` edge function now passes
  through `brand_ink` / `brand_accent` (hex-validated) and `logo_url`
  (https-only) when YourLoyalty sends them; the panel exposes them to the
  dossier. Until YourLoyalty's summary includes them, the bridge still
  proposes name/e-mail and says so honestly.
- **Used-in tracking**: composing a template records the use on the logo
  asset (`used_in`, device cache pre-migration; `brand_asset_uses` table
  after BK3 migration).

## Migration — applied 31 Dec 2026

`supabase/migrations/20261229220000_brand_kit_bk3.sql` adds
`brand_asset_uses` and `brand_bridge_proposals` (owner-only RLS, additive).
Applied after the restore drill (#72) acceptance, with BK1/BK2 migrations. Pages work
without it.

## Manual test

1. Admin › Dossiers › a client with a filled kit › Marque & assets.
2. Prompt « flyer -20% rentrée recto verso » → Composer: preview in kit
   colours, 250 € line, impression exclue, brief copyable, no logo/colour
   questions. Annuler le brouillon clears it; nothing was created.
3. Prompt « story -10% ce week-end » → story template + priced line.
4. Client matched to a YourLoyalty shop: bridge lists fields; tick one,
   confirm → kit updated, shop unchanged. Untick all → confirm refuses.
5. Phone width: preview, lines and bridge rows fit without sideways scroll.

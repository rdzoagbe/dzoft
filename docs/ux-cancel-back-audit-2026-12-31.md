# DZOFT — Cancel / Back acceptance pass, 31 December 2026

**Tracking:** GitHub issue #59. Follows `docs/ux-cancel-back-audit-2026-11-20.md`.
**Scope:** every editable surface added or reworked since 20 Nov (quote redo,
brief calculator, brand kit BK1–BK4, collaboration preview, deliverables,
feature progress, marketing prepare, YourLoyalty panel, project-form link,
case finder, create menu), re-checked against the November surfaces.
Code + synthetic tests only; no production data, no finance correction
(#64), no passkey (#57), no translation work (PR #265).

## Rule (unchanged)

Cancel/Annuler discards only unsaved edits and never calls the server.
While a save/upload/send is in flight, Cancel/Close/Escape must not make
the action look cancelled: controls stay visible/disabled and the real
outcome is shown. Form Cancel is never an undo of a committed payment or
an issued invoice.

## Findings

| Surface | Result |
| --- | --- |
| **Deliverables add form** (`admin/deliverables.js`) | **Fixed.** The `<details>` form had Save but no labelled Cancel; removal had no in-flight guard and failed silently; an upload could race a removal (lost update) and a background re-render could wipe the uploading form. Now: bilingual « Annuler sans rien envoyer / Cancel without sending anything » clears and closes with no upload; one `busy` guard covers save/remove/cancel/re-render; removal failure is shown and says nothing was deleted. |
| **YourLoyalty suspend / extend-trial forms** (`admin/yourloyalty-panel.js`) | **Fixed.** Submit was disabled while sending, but « Fermer sans rien changer » stayed clickable, so a suspension/trial extension already on its way could look cancelled. Close is now disabled while sending, and close/toggle/filter/search are guarded in the handlers. |
| **Marketing prepare dialog** (`admin/marketing-prepare.js`) | **Fixed.** Cancel/Escape during draft creation closed the window, then the created draft reopened it; closing during the private-direction save could look like a discard while the save landed. `mayLeave()` now refuses (with a bilingual message) while creating or saving. |
| Brief calculator (`admin/brief-quote.js`) | OK: Annuler + Retour à la révision, dirty close asks first, panel never saves/sends by itself. Pinned by test. |
| Collaboration preview (`admin/collaboration.js`) | OK: both forms have Annuler/Cancel (reset), local-only preview, no async write. Pinned. |
| Project-form link (`admin/project-form-link.js`) | OK: Fermer/Close via `method="dialog"` (Escape works), nothing recorded. Pinned. |
| Feature progress (`admin/feature-progress.js`) | OK: inline add/status/rename/remove; every control disabled while saving; validation/removal confirm first. Pinned. |
| Brand kit BK3/BK4, dossier import (`admin/brand-kit-bk3-ui.js`, `admin/dossier-brandkit.js`) | OK: Discard draft, Annuler/Retour (sans importer), apply/import buttons disable themselves in flight. |
| Case finder, create menu | OK: Escape closes, focus returns. Pinned. |
| November surfaces (payments, pending status, invoice link/send, settings, MFA, client portal, change requests, work items, message draft) | Re-checked in source; existing guards and tests retained, including the invoice-send dialog's busy-locked Close/Escape. |
| Public quote wizard (`devis.html` / `en/quote.html`) | OK: Retour at each step, send buttons disabled while sending. |
| Quote send review (`admin/devis.html`, `#qw-send-dialog`) | Known gap at first pass (`admin/devis.html` was being edited by PR #265); **fixed in the follow-up below** once #265 merged. |
| Credit-note dialog (`admin/suivi.html`) | Issued-invoice correction semantics stay #64 scope; the UI-only in-flight Cancel lock was added in the follow-up below (no RPC/amount change). |

## Regression coverage

`tests/ux-cancel-acceptance-20261231.test.cjs` pins the three fixes, the
already-safe surfaces, and the cache bumps (`?v=20261231cancel59`) so the
installed PWA picks the new scripts up.

## Follow-up evidence pass, 31 December 2026 (after PR #265 merged)

Re-audited every dialog/form submit path in admin, client espace and the
shared assets (dialogs, `method="dialog"` forms, submit handlers, async
writes with a Cancel/Back/Close beside them). Remaining in-flight escapes
found and fixed with the same busy pattern (escape visible but
disabled/guarded, Escape refused, outcome shown, failure re-enables):

| Surface | Gap fixed |
| --- | --- |
| Quote send review (`admin/devis.html`) | « Retour à l'éditeur »/Escape live during drain+lock+patch; validity read after the drain. Now Back+confirm disabled, Escape refused, choices frozen at confirm. |
| Credit-note dialog (`admin/suivi.html`) | Annuler/Escape live while issuing. UI lock only; RPC, amounts and #64 correction semantics untouched. |
| Manual-share dialog (`assets/change-requests.js`) | Fermer/Escape live while confirming a manual send. |
| Brand kit form (`admin/dossier-brandkit.js`) | Annuler/Retour/save live during save and logo/photo upload (upload implicitly saves the kit); double submit possible. |
| Work-item edit (`admin/work-items.js`) | Annuler live during save (the publish form already guarded it). |
| Client espace (`espace/index.html`) | Question Annuler live during send; withdrawal « Retour sans rien changer » live during the declaration. |
| Settings payment + paste-a-request (`admin/index.html`) | Annuler live during save/insert; double submit possible. |

Evidence, synthetic data only (no production records, receipts, messages
or invoices):

- `tests/ux-cancel-evidence-20261231b.test.cjs` pins each fix, the FR/EN
  labels (page text + `admin/english.js` dictionary / `tr()` / `L()`
  pairs) and the PWA cache bumps (`20261231cancel59b`, `c59=20261231`).
- `e2e/ux-cancel-safety.spec.mjs` now also drives the quote send review in
  a real browser, French and English, on both Playwright projects
  (desktop 1365 px and phone 390 px, touch): Back before confirming
  closes with nothing sent and the editor still editable; with the send
  write held open, Back/confirm are disabled and Escape does not close
  the dialog; once the write lands the dialog closes and the version is
  locked. Existing specs cover the priced-line delete confirmation and
  the client change-request Cancel during a held save, also on both
  projects; `e2e/mobile-overflow.spec.mjs` covers 360/390/430 px fit.

## Still required before closing #59

- Signed-in owner + client pass in French and English, desktop and the
  installed phone PWA (~390 px), with draft/disposable fixtures only:
  open each form, Cancel, confirm nothing changed; start a save/upload,
  confirm Cancel/Escape cannot hide it and the outcome is shown. The
  synthetic browser evidence above does not replace this human pass on
  the real installed app.
- No real receipts, messages or invoices should be created for this check.

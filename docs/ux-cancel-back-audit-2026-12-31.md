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
| Quote send review (`admin/devis.html`, `#qw-send-dialog`) | **Known gap, not fixed here:** confirm disables itself, but « Retour à l'éditeur »/Escape stay live during the async lock+patch, so backing out mid-send can look like nothing was sent while the version locks (and mail/WhatsApp then open). `admin/devis.html` is being edited by PR #265; fix right after it merges with the same busy pattern as the invoice-send dialog. |
| Credit-note dialog (`admin/suivi.html`) | Not touched: issued-invoice correction is #64 scope. Its Cancel should get the same in-flight lock as part of that work. |

## Regression coverage

`tests/ux-cancel-acceptance-20261231.test.cjs` pins the three fixes, the
already-safe surfaces, and the cache bumps (`?v=20261231-cancel59`) so the
installed PWA picks the new scripts up.

## Still required before closing #59

- Signed-in owner + client pass in French and English, desktop and the
  installed phone PWA (~390 px): open each form, Cancel, confirm nothing
  changed; start a save/upload, confirm Cancel/Escape cannot hide it and
  the outcome is shown.
- The quote send-review busy lock above, after PR #265 merges.
- No real receipts, messages or invoices should be created for this check;
  use draft/disposable fixtures.

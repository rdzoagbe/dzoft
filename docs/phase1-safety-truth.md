# DZOFT Phase 1 — Safety & truth (29 Dec 2026)

Approved order: quote redo (done, PR #238) → Phase 1 safety → Phase 3 shell.
This change covers the three code items; the **restore drill (#72) is Roland's
manual step** and gates applying the migration below.

## 1. Send marks sent, everywhere

One definition (`DzoftQuoteWorkspace.sendPatch` in `assets/quote-workspace.js`):
status `envoyé` + `sent_at` (first send wins, never rewritten) + `shared` for the
client space + locked version data (`data.qw.lockedAt`, first lock wins).
Accepted/declined quotes keep their status.

Paths audited:

| Path | Before | Now |
| --- | --- | --- |
| Editor « Relire & envoyer » (espace/e-mail/WhatsApp) | marked sent + locked | same, via `sendPatch` |
| Editor « Préparer l'e-mail » / « WhatsApp » buttons | opened Hotmail/wa.me, **did not mark sent or lock** | open the same send review with that channel pre-ticked; confirming marks sent + locks, then opens the prepared message. Already sent/locked/accepted = direct re-send |
| Suivi « Visible dans l'espace client » toggle | set `sent_at`, status only if `brouillon`, no version lock (unsharing made it editable again) | same `sendPatch` whatever the previous status; unsharing hides it but never un-sends or unlocks |
| Suivi e-mail / WhatsApp / Hotmail buttons | guarded by `shared` | unchanged (already true state) |
| Suivi « Copier » (portal link) | copyable before sharing, to send manually unmarked | refused until shared/accepted, with the reason |
| Editor summary text | included an internal instruction (« Avant d'envoyer ce lien… ») in the client message when unshared | removed; client text only |
| Marketing « Idées et message » | message asking for ideas, draft explicitly not shared | unchanged — it does not send the quote |
| Print / PDF (editor) | prints | unchanged: printing is not sending; the send review is the marking gesture |

Nothing auto-sends: e-mail/WhatsApp are still prepared for Roland to press Send,
espace still uses the existing notification outbox.

## 2. Global search (admin)

`admin/case-finder.js` rewritten: searches **only what the owner session already
loaded** (`loadAll()`, RLS-filtered) — clients, devis, projets (accepted quotes,
one result not two), demandes, documents (invoices on loaded quotes), messages.
No new request, nothing before sign-in, deleted rows excluded, accent-insensitive.
A result **opens the record**: quote → editor, project/document → suivi
(document → `#billing`), client → fiche, demande → expanded in Demandes with
focus, message → conversation. Doors: the dossiers search box and **Cmd/Ctrl-K**
anywhere in the admin; ↑/↓ + Enter, Escape closes; FR/EN labels. The dashboard
« Rechercher un dossier » button now focuses the search box.

Limits, honestly: documents = invoices already loaded (project files/docs are
loaded lazily elsewhere and are not searched yet); messages are the loaded list
(the existing `loadAll` ceiling from the audit is unchanged).

## 3. Version / actor tracking

Design: `row_version` (internal write counter — not the client-facing quote
`version` v1/v2) + `updated_by` (auth.uid) + `updated_actor`
(`owner|client|system`) + `updated_at`, on `quotes` (devis **and** projet),
`clients`, `leads`. Stamped by a BEFORE INSERT/UPDATE trigger
(`supabase/migrations/20261229180000_row_version_actor.sql`, **additive; applied 31 Dec 2026 after restore-drill acceptance**: the counter is always `old+1`, a client cannot forge or rewind it.
RLS untouched; portal payloads list fields explicitly, so nothing new reaches
clients.

Optimistic concurrency where safe: `sb.updateVersioned(table,id,row,expected)`
adds `row_version=eq.N`; zero rows back = `version_conflict`, nothing written.
Used by: editor autosave + send confirm (the whole-blob `data` write — the
dangerous one), suivi quote-defining writes (share/status/data), client fiche
save, demande status. Plain field autosaves in suivi (steps, notes) keep
last-write-wins so two quick edits never spuriously conflict. Before the
migration `row_version` is absent and every call is exactly today's plain
update — pages work before and after, no flag day.

Not done here (documented, later phases): version-checking every RPC/blob write,
an append-only activity log with actor (Phase 4 collaboration), roles/invites.

## Manual checks for Roland

1. Restore drill #72, then apply `20261229180000_row_version_actor.sql`
   (and the quote-workspace migration if not yet applied).
2. Editor: on a draft, « Préparer l'e-mail » → review opens, e-mail pre-ticked →
   confirm → version locked, list shows Envoyé, Hotmail opens. Same WhatsApp.
3. Suivi: toggle « Visible » on a draft → Envoyé + locked in editor; untoggle →
   hidden but still locked/envoyé. « Copier » before sharing explains itself.
4. Cmd-K: search a client, a quote number, an invoice number, a message word;
   Enter opens each record; Escape closes. Repeat in English.
5. Two tabs on one draft quote (after migration): edit in both; the stale tab
   says « modifié ailleurs… rechargez » instead of overwriting.

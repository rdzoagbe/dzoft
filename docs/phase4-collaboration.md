# Phase 4 — collaboration (29 Dec 2026, approved plan)

Goal: a second person (project manager, accountant, trainee) can work in
DZOFT **without god-mode and without shared credentials** — the audit's
friction #1. Daily sign-in stays code-free (owner decision, 26 Dec);
sensitive actions get a fresh step-up instead.

**Status of this change:** design + staged plan + flag-gated preview UI +
additive migration file. **Migration applied 31 Dec 2026 after restore-drill acceptance; flag stays off, no team members, no access
granted to anyone.** The preview (`?collab=1` on a device) validates
invites/queue/comments locally and is labelled as such; it sends nothing.

## Roles & scope

| Role | Can | Cannot |
|---|---|---|
| **Owner** (Roland) | everything | — |
| **PM** (chef de projet) | dossiers, quotes (edit+send), projects, messages, documents, brand kit, assign, comment, read finance | team, record/correct money, backup, legal, prices |
| **Viewer** (lecture seule) | read dossiers/quotes/projects/messages/documents/brand, comment | send, edit, money |

Scope per member: **all dossiers** or **assigned only** (viewer defaults
to assigned). Capability matrix: `assets/collaboration.js` `CAPS`, mirrored
in SQL `team_can()`; `tests/collaboration.test.cjs` keeps them identical.

## Invite flow

1. Owner: Équipe card → e-mail + role + scope → **step-up confirmation**.
2. System creates `team_invitations` row (token stored **hashed**, 7-day
   expiry, single use) and e-mails a magic-link invite (existing Brevo
   outbox pattern). Owner role can never be invited.
3. Invitee signs in with the invited e-mail (magic link, no password),
   accepts → `team_members` row activated, activity `invite` logged.
4. Revoke is instant (`status='revoked'`); every capability check reads
   status, so open sessions lose access on next request. Invites are
   revocable before acceptance too.

## Assignment, comments, activity

- **Assignment:** one owner of the next action per dossier/quote/lead
  (`assignments`, unique per subject). Aujourd'hui gains a queue filter:
  *À moi + non assigné* (default for PM/viewer, so nothing falls between
  two people), *À moi*, *Non assigné*, *Tout*. Owner default: *Tout*.
- **Comments:** internal by default, client-visible only when explicitly
  chosen each time; plain text ≤ 4000 chars; shown in the dossier.
  Client-visible comments surface in the espace in a later stage.
- **Activity:** append-only `activity_log` (actor, kind, subject,
  visibility, detail ≤ 300). No update/delete policy for anyone.
  This also closes the audit's "actor-blind" gap together with the
  Phase 1 `row_version/updated_by` columns.

## Step-up for sensitive actions

`team.invite/role/revoke`, `finance.record/correct`, `backup.export/
restore`, `legal.edit`, `catalogue.price`, `account.delete` require a
fresh identity confirmation (≤ 10 min): magic-link re-auth or passkey
where enrolled. Enforced server-side (edge/RPC) in stage 4.3 — the UI
asking is never the enforcement. This reframes gate **#57**: passkey is
one step-up method, not the daily door.

## RLS model & staged rollout (the important part)

Today `is_owner()` gates ~everything. **We do not flip it globally.**
Each stage is its own migration + tests + live check, reversible by
re-applying the previous policy:

- **4.0 (this change):** tables + `my_team_member()` / `team_can(cap)` /
  `team_step_up_actions()`; team tables owner-only (+ roster/assignment/
  comment/activity read for members); **existing policies untouched** —
  applying the migration alone grants a second person nothing.
- **4.1:** invite/accept/revoke RPCs + e-mail; owner invites a test PM;
  PM can sign in and sees only the Équipe/roster + assigned queue shell.
- **4.2:** read surfaces swap `is_owner()` → `team_can('*.read')` one by
  one (dossiers → quotes → projects → messages → documents), each with
  SQL tests proving viewer/assigned-scope isolation and client isolation
  unchanged. `loadAll()` must become permission-filtered here — a PM
  must never receive rows outside scope in the browser.
- **4.3:** write surfaces (`quote.edit/send`, `message.send`, `assign`,
  `comment.write`) + step-up enforcement + per-person notifications
  (owner-push becomes per-member preferences).
- **4.4:** client-visible comments in espace, mentions, presence-free
  "last seen by" on messages; portal token demoted to expiring
  view-only guest door.

Preconditions before 4.1: restore drill **#72** verified (structural
migration rule), Phase 1 version/actor migration applied, Phase 3 merged.

## Decisions needed from Roland

1. **Who is the second person first** — PM (full day-to-day) or viewer
   (accountant/read-only)? Recommendation: start viewer, promote later.
2. **Scope default for a PM:** all dossiers or assigned only?
   Recommendation: assigned only until trust is established.
3. **Step-up method:** magic-link re-auth (works today) vs passkey
   (needs RP-ID fix on dzoft.com, gate #57). Recommendation: magic link
   first, passkey as alternative later.
4. **Finance read for PM:** currently included (`finance.read`).
   Keep, or hide money from PM entirely?
5. **Client-visible comments** in espace (4.4): wanted, or keep all
   comments internal and use Messages for clients? Recommendation:
   internal only; Messages already exists.

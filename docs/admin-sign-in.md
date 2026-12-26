# Admin sign-in (26 Dec 2026)

Roland's decision: **no authenticator code** at admin sign-in. Email magic
link first, password as quiet fallback. The code screen is gone from the
boot path, the auxiliary pages (devis/suivi) and the edge functions.

Server gate unchanged in shape, simpler in rule: `public.is_owner()` is the
owner marker (`app_metadata.dzoft_owner`) alone — no AAL2, no TOTP/WebAuthn
freshness. RLS policies calling `is_owner()` are untouched. Migration:
`supabase/migrations/20261226120000_owner_no_authenticator_code.sql`
(apply manually in Supabase RD-Clients; deploy edge functions
notify-client, owner-push, yourloyalty-summary,
process-notification-outbox).

## Risk, accepted by the owner

The inbox is now the master key: whoever can read the owner's email can
request a link and enter the admin (client and payment data). Mitigation:
the email account itself must have a strong password and its own
two-factor authentication, and recovery options kept current.

## Rollback

Re-apply `supabase/migrations/20261118080000_owner_mfa_window_7_days.sql`
(server) and revert this change (client prompts + edge functions). The
enrolled TOTP factor is left in place, so rollback needs no re-enrolment.
Factor management in Settings remains available but harmless: enrolling or
removing a factor no longer changes sign-in.

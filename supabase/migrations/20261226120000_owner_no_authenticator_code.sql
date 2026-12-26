-- Roland's choice (26 Dec 2026): no authenticator code at admin sign-in.
-- Email magic link (or password fallback) only. is_owner() is now the
-- owner marker alone: no AAL2, no TOTP/WebAuthn freshness window.
-- Risk accepted by the owner: the inbox is the master key. The email
-- account itself must therefore have strong protection (its own 2FA).
-- Rollback: re-apply 20261118080000_owner_mfa_window_7_days.sql.
create or replace function public.is_owner()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select coalesce((select auth.jwt() -> 'app_metadata' ->> 'dzoft_owner'), '') = 'true'
$function$;

// DZOFT · the yourloyalty panel of the admin dashboard (18 Dec 2026, Roland's request: sign in once, see both).
// yourloyalty is Roland's other product (loyalty cards for local shops), on its own site and its own database.
// The owner's admin page calls this function; it checks the owner and his second factor like owner-push, then asks
// yourloyalty's server for its totals with a shared secret kept in this function's secrets (never in Git, never sent
// to the browser). The owner's DZOFT session never leaves DZOFT. Read-only: totals per shop, no client record.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
function claims(token: string) {
  try {
    const p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(p + "=".repeat((4 - p.length % 4) % 4)));
  } catch { return {}; }
}
const SECOND_FACTORS = ["totp", "mfa/totp", "mfa/webauthn", "webauthn"];
function recentSecondFactor(payload: any) {
  const now = Math.floor(Date.now() / 1000);
  return Array.isArray(payload?.amr) && payload.amr.some((e: any) => {
    const at = Number(e?.timestamp);
    return SECOND_FACTORS.includes(e?.method) && Number.isFinite(at) && at <= now + 120 && now - at <= 7 * 24 * 60 * 60;
  });
}

// Only what the panel shows is passed on, with the expected types: nothing else yourloyalty might answer reaches the page.
const text = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : null;
const count = (v: unknown) => Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0;
const day = (v: unknown) => typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v.slice(0, 40) : null;
export function clean(data: any) {
  const t = data?.totals ?? {};
  return {
    generated_at: day(data?.generated_at),
    totals: {
      shops: count(t.shops), subscribed: count(t.subscribed), trial: count(t.trial), suspended: count(t.suspended),
      clients: count(t.clients), visits_30d: count(t.visits_30d),
    },
    shops: (Array.isArray(data?.shops) ? data.shops : []).slice(0, 200).map((s: any) => ({
      name: text(s?.name, 120) ?? "", city: text(s?.city, 80), plan: text(s?.plan, 20) ?? "",
      created_at: day(s?.created_at), trial_ends_at: day(s?.trial_ends_at),
      subscription_status: text(s?.subscription_status, 30), subscription_period_end: day(s?.subscription_period_end),
      subscription_cancel_at_period_end: s?.subscription_cancel_at_period_end === true,
      clients: count(s?.clients), visits_30d: count(s?.visits_30d),
    })),
    events: (Array.isArray(data?.events) ? data.events : []).slice(0, 10).map((e: any) => ({
      created_at: day(e?.created_at), action: text(e?.action, 40) ?? "", shop_name: text(e?.shop_name, 120),
    })),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  // Who is calling? The owner only, with a recent second factor.
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = await db.auth.getUser(token);
  const me = who?.user;
  if (!me || me.app_metadata?.dzoft_owner !== true) return json({ error: "forbidden" }, 403);
  const verified = (me.factors || []).some((f: { status: string }) => f.status === "verified");
  if (verified) {
    const c = claims(token);
    if (c.aal !== "aal2" || !recentSecondFactor(c)) return json({ error: "second_factor_required" }, 403);
  }

  const secret = (Deno.env.get("YOURLOYALTY_PANEL_SECRET") || "").trim();
  if (secret.length < 32) return json({ error: "not_configured" }, 503);
  const base = (Deno.env.get("YOURLOYALTY_URL") || "https://fidelite.dzoft.com").replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/.test(base)) return json({ error: "not_configured" }, 503);

  try {
    const r = await fetch(base + "/api/dzoft/summary", {
      headers: { Authorization: "Bearer " + secret, Accept: "application/json" },
      signal: AbortSignal.timeout(12000), redirect: "error",
    });
    if (r.status === 401) return json({ error: "secret_refused" }, 502);
    if (!r.ok) return json({ error: "unavailable" }, 502);
    return json(clean(await r.json()));
  } catch {
    return json({ error: "unavailable" }, 502);
  }
});

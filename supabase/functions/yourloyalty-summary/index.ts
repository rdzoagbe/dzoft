// DZOFT · the yourloyalty panel of the admin dashboard (18 Dec 2026, Roland's request: sign in once, see both).
// yourloyalty is Roland's other product (loyalty cards for local shops), on its own site and its own database.
// The owner's admin page calls this function; it checks the owner like owner-push, then asks
// yourloyalty's server for its totals with a shared secret kept in this function's secrets (never in Git, never sent
// to the browser). The owner's DZOFT session never leaves DZOFT. Per shop: totals and the owner's address, never a client record.
// 18 Dec 2026, Roland: « that is my admin console, I need all to be there » → the same function also suspends or restores a
// shop (action « suspend » / « restore »), as the yourloyalty console does; the reason is kept in yourloyalty's journal.
// 19 Dec 2026: « shop » reads one shop's page (details, its journal, its payments) and « extend_trial » extends a free trial.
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

// Only what the panel shows is passed on, with the expected types: nothing else yourloyalty might answer reaches the page.
const text = (v: unknown, max: number) => typeof v === "string" ? v.slice(0, max) : null;
const count = (v: unknown) => Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0;
// An amount in cents, or nothing: yourloyalty sends null when it could not read the subscriptions, and the page then shows a dash.
const cents = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100_000_000 ? v : null;
const day = (v: unknown) => typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v.slice(0, 40) : null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (v: unknown) => typeof v === "string" && UUID.test(v) ? v : null;
// BK3 bridge: shop brand colours/logo, only when YourLoyalty sends them and
// only in the exact expected shape (hex colour, https logo URL).
const hexColour = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null;
const httpsUrl = (v: unknown) => typeof v === "string" && /^https:\/\/[a-z0-9.-]+(?::\d+)?\/[^\s"'<>]*$/i.test(v) ? v.slice(0, 500) : null;
const shopFields = (s: any) => ({
  id: uuid(s?.id), name: text(s?.name, 120) ?? "", city: text(s?.city, 80), plan: text(s?.plan, 20) ?? "",
  created_at: day(s?.created_at), trial_ends_at: day(s?.trial_ends_at),
  subscription_status: text(s?.subscription_status, 30), subscription_period_end: day(s?.subscription_period_end),
  subscription_cancel_at_period_end: s?.subscription_cancel_at_period_end === true,
  owner_email: text(s?.owner_email, 200), clients: count(s?.clients), clients_offers: count(s?.clients_offers),
  visits_30d: count(s?.visits_30d), last_visit_at: day(s?.last_visit_at), offers_month: count(s?.offers_month),
  monthly_cents: cents(s?.monthly_cents),
  brand_ink: hexColour(s?.brand_ink), brand_accent: hexColour(s?.brand_accent),
  logo_url: httpsUrl(s?.logo_url),
  // BK3 bridge compares/imports these from the summary list too: same
  // bounded strings cleanShop already forwards for one shop's page.
  address_line: text(s?.address_line, 120), opening_hours: text(s?.opening_hours, 300),
  slug: typeof s?.slug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s.slug) ? s.slug.slice(0, 60) : null,
});
const journal = (list: unknown) => (Array.isArray(list) ? list : []).slice(0, 30).map((e: any) => ({
  created_at: day(e?.created_at), action: text(e?.action, 40) ?? "", shop_name: text(e?.shop_name, 120), reason: text(e?.reason, 200),
  days: Number.isInteger(e?.days) && e.days >= 1 && e.days <= 365 ? e.days : null,
}));
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const STATES = ["paid", "failed", "refunded", "pending"];
// What the merchant gave when signing up (20 Dec 2026): the kind of shop among a fixed list, a SIRET of 14 digits, a postal code of 5.
const KINDS = ["barber", "hairdresser", "beauty", "bakery", "restaurant", "cafe", "shop", "other"];
const digits = (v: unknown, n: number) => typeof v === "string" && new RegExp("^[0-9]{" + n + "}$").test(v) ? v : null;
// One shop's page (19 Dec 2026): the list's fields, plus its address, hours, card, its own journal and its payments.
// Payments: date, amounts in cents and a state among four words; null when yourloyalty could not read them.
export function cleanShop(s: any) {
  const slug = text(s?.slug, 60);
  return {
    ...shopFields(s),
    slug: slug && SLUG.test(slug) ? slug : null,
    address_line: text(s?.address_line, 120), postal_code: digits(s?.postal_code, 5), opening_hours: text(s?.opening_hours, 300),
    owner_name: text(s?.owner_name, 80), business_type: KINDS.includes(s?.business_type) ? s.business_type : null,
    business_type_other: s?.business_type === "other" ? text(s?.business_type_other, 60) : null, siret: digits(s?.siret, 14),
    stamp_target: Number.isInteger(s?.stamp_target) && s.stamp_target >= 2 && s.stamp_target <= 30 ? s.stamp_target : null,
    reward_text: text(s?.reward_text, 120),
    payments: Array.isArray(s?.payments) ? s.payments.slice(0, 24).map((p: any) => ({
      created_at: day(p?.created_at), amount_cents: cents(p?.amount_cents), refunded_cents: cents(p?.refunded_cents) ?? 0,
      currency: text(p?.currency, 3) ?? "eur", state: STATES.includes(p?.state) ? p.state : "pending",
    })).filter((p: any) => p.created_at && p.amount_cents !== null) : null,
    events: journal(s?.events),
  };
}
export function clean(data: any) {
  const t = data?.totals ?? {};
  return {
    generated_at: day(data?.generated_at),
    totals: {
      shops: count(t.shops), subscribed: count(t.subscribed), trial: count(t.trial), suspended: count(t.suspended),
      clients: count(t.clients), visits_30d: count(t.visits_30d), monthly_cents: cents(t.monthly_cents),
    },
    shops: (Array.isArray(data?.shops) ? data.shops : []).slice(0, 200).map(shopFields),
    events: journal(data?.events),
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const raw = await req.text();
  if (raw.length > 2000) return json({ error: "too_long" }, 413);
  let b: any;
  try { b = JSON.parse(raw || "{}"); } catch { return json({ error: "bad_request" }, 400); }
  const action = String(b?.action || "summary");
  if (!["summary", "suspend", "restore", "shop", "extend_trial"].includes(action)) return json({ error: "bad_request" }, 400);

  // Who is calling? The owner only.
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = await db.auth.getUser(token);
  const me = who?.user;
  if (!me || me.app_metadata?.dzoft_owner !== true) return json({ error: "forbidden" }, 403);
  // No authenticator code (26 Dec 2026): owner marker is the gate.

  const secret = (Deno.env.get("YOURLOYALTY_PANEL_SECRET") || "").trim();
  if (secret.length < 32) return json({ error: "not_configured" }, 503);
  const base = (Deno.env.get("YOURLOYALTY_URL") || "https://fidelite.dzoft.com").replace(/\/+$/, "");
  if (!/^https:\/\/[a-z0-9.-]+$/.test(base)) return json({ error: "not_configured" }, 503);

  try {
    if (action === "shop") {
      // One shop's page. Read-only.
      if (!uuid(b?.shop_id)) return json({ error: "bad_request" }, 400);
      const r = await fetch(base + "/api/dzoft/shop?id=" + b.shop_id, {
        headers: { Authorization: "Bearer " + secret, Accept: "application/json" },
        signal: AbortSignal.timeout(12000), redirect: "error",
      });
      if (r.status === 401) return json({ error: "secret_refused" }, 502);
      if (r.status === 404) return json({ error: "shop_not_found" }, 404);
      if (!r.ok) return json({ error: "unavailable" }, 502);
      return json({ shop: cleanShop(await r.json()) });
    }
    if (action === "extend_trial") {
      // Extend a shop's free trial by a whole number of days (1 to 365); yourloyalty keeps the line in its journal.
      const days = b?.days;
      if (!uuid(b?.shop_id) || !Number.isInteger(days) || days < 1 || days > 365) return json({ error: "bad_request" }, 400);
      const w = await fetch(base + "/api/dzoft/trial", {
        method: "POST",
        headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ shop_id: b.shop_id, days }),
        signal: AbortSignal.timeout(12000), redirect: "error",
      });
      if (w.status === 401) return json({ error: "secret_refused" }, 502);
      if (w.status === 404) return json({ error: "shop_not_found" }, 404);
      if (w.status === 400) {
        const why = await w.json().catch(() => ({}));
        return json({ error: ["not_trial", "too_far"].includes(why?.error) ? why.error : "bad_request" }, 400);
      }
      if (!w.ok) return json({ error: "unavailable" }, 502);
      return json({ ok: true, result: "ok" });
    }
    if (action !== "summary") {
      // Suspend or restore one shop. A suspension needs its reason (3 to 200 characters), kept in yourloyalty's journal.
      const reason = String(b?.reason || "").trim();
      if (!uuid(b?.shop_id) || (action === "suspend" && (reason.length < 3 || reason.length > 200))) return json({ error: "bad_request" }, 400);
      const w = await fetch(base + "/api/dzoft/suspend", {
        method: "POST",
        headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ shop_id: b.shop_id, suspended: action === "suspend", reason: action === "suspend" ? reason : null }),
        signal: AbortSignal.timeout(12000), redirect: "error",
      });
      if (w.status === 401) return json({ error: "secret_refused" }, 502);
      if (w.status === 404) return json({ error: "shop_not_found" }, 404);
      if (!w.ok) return json({ error: "unavailable" }, 502);
      const done = await w.json();
      return json({ ok: true, result: done?.result === "unchanged" ? "unchanged" : "ok" });
    }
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

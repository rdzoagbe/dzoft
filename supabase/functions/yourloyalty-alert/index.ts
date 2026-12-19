// DZOFT · yourloyalty alerts on the owner's phone (19 Dec 2026, Roland's choice).
// yourloyalty (Roland's other product, its own site and database) calls this function when a shop signs up, subscribes,
// has a failed payment or its subscription ends. « Verify JWT » is off: the caller is yourloyalty's server, not a person,
// so the request is checked here against the shared secret YOURLOYALTY_PANEL_SECRET (the one the panel already uses;
// in this function's secrets, never in Git). It only queues a notification through the database function
// yourloyalty_alert: what happened and the shop's name, never an amount, never a person. Nothing is read or returned.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const KINDS = ["shop_created", "subscription_started", "payment_failed", "subscription_ended"];

// Same length and same content, compared without stopping at the first difference.
async function same(a: string, b: string) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const secret = (Deno.env.get("YOURLOYALTY_PANEL_SECRET") || "").trim();
  if (secret.length < 32) return json({ error: "not_configured" }, 503);
  if (!(await same(req.headers.get("Authorization") || "", "Bearer " + secret))) return json({ error: "forbidden" }, 401);

  const raw = await req.text();
  if (raw.length > 1000) return json({ error: "too_long" }, 413);
  let b: any;
  try { b = JSON.parse(raw || "{}"); } catch { return json({ error: "bad_request" }, 400); }
  const kind = String(b?.kind || "");
  if (!KINDS.includes(kind)) return json({ error: "bad_request" }, 400);
  const shop = typeof b?.shop === "string" ? b.shop.slice(0, 80) : "";

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("yourloyalty_alert", { p_kind: kind, p_shop: shop });
  if (error || data !== "ok") return json({ error: "unavailable" }, 502);
  return json({ ok: true });
});

// DZOFT · notifications on the owner's phone and computer (Web Push to the installed admin app), 15 Dec 2026.
// Two kinds of callers, so « Verify JWT » is off and each request is checked here:
//  - the owner's admin page (his session, second factor checked like notify-client): « key » (public key for this device),
//    « subscribe », « unsubscribe », « test »;
//  - the database (trigger or scheduled retry), with the Vault secret dzoft_owner_push_token: « deliver ».
// The key pair is created here once and stored in the private schema (never in Git, never shown). The notification says what
// happened and the client's first name (Roland's choice); never a message text, an amount or a document.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import webpush from "npm:web-push@3.6.7";

const SUBJECT = "mailto:dzoft.pro@outlook.com"; // public contact, asked by the push services
const BASE = "https://rdzoagbe.github.io/dzoft/admin/";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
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
type Sub = { endpoint: string; p256dh: string; auth: string };
type Item = { id: number; title: string; body: string; url: string; tag: string | null };
export const validSubscription = (s: any): s is { endpoint: string; keys: { p256dh: string; auth: string } } =>
  !!s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length <= 1000 &&
  typeof s.keys?.p256dh === "string" && s.keys.p256dh.length >= 20 && s.keys.p256dh.length <= 200 &&
  typeof s.keys?.auth === "string" && s.keys.auth.length >= 8 && s.keys.auth.length <= 100;
// Only pages of the admin app can be opened from a notification.
export const safeUrl = (url: string) => /^(index|suivi)\.html[\w#?=/&.-]*$/.test(url) ? BASE + url : BASE + "index.html";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const raw = await req.text();
  if (raw.length > 4096) return json({ error: "too_long" }, 413);
  let b: any;
  try { b = JSON.parse(raw || "{}"); } catch { return json({ error: "bad_request" }, 400); }
  const action = String(b?.action || "");

  // Who is calling?
  const secret = req.headers.get("X-DZOFT-Push-Secret") || "";
  let fromDatabase = false;
  if (secret) {
    const { data } = await db.rpc("verify_owner_push_token", { p_token: secret });
    if (data !== true) return json({ error: "forbidden" }, 401);
    fromDatabase = true;
  } else {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await db.auth.getUser(token);
    const me = who?.user;
    if (!me || me.app_metadata?.dzoft_owner !== true) return json({ error: "forbidden" }, 403);
    const verified = (me.factors || []).some((f: { status: string }) => f.status === "verified");
    if (verified) {
      const c = claims(token);
      if (c.aal !== "aal2" || !recentSecondFactor(c)) return json({ error: "second_factor_required" }, 403);
    }
  }
  if (fromDatabase !== (action === "deliver")) return json({ error: "forbidden" }, 403);

  const { data: state, error } = await db.rpc("owner_push_state");
  if (error || !state) return json({ error: "unavailable" }, 503);
  let pub: string = state.public_key, priv: string = state.private_key;
  if (!pub || !priv) {
    // First use: create the key pair here, keep it in the private schema. If two calls race, the first one stored wins.
    const keys = webpush.generateVAPIDKeys();
    const { data: stored } = await db.rpc("owner_push_save_keys", { p_public: keys.publicKey, p_private: keys.privateKey });
    if (stored === keys.publicKey) { pub = keys.publicKey; priv = keys.privateKey; }
    else { const again = await db.rpc("owner_push_state"); pub = again.data?.public_key; priv = again.data?.private_key; }
    if (!pub || !priv) return json({ error: "unavailable" }, 503);
  }

  if (action === "key") return json({ public_key: pub });
  if (action === "subscribe" || action === "unsubscribe") {
    const s = b.subscription;
    if (action === "unsubscribe" ? typeof s?.endpoint !== "string" : !validSubscription(s)) return json({ error: "bad_subscription" }, 400);
    const { data, error: e } = await db.rpc("owner_push_device", {
      p_action: action === "subscribe" ? "add" : "remove", p_endpoint: s.endpoint,
      p_p256dh: s.keys?.p256dh ?? "", p_auth: s.keys?.auth ?? "", p_device: String(b.device || "").slice(0, 80) || null,
    });
    if (e) return json({ error: "unavailable" }, 503);
    return json({ ok: true, devices: data?.devices ?? 0 });
  }

  webpush.setVapidDetails(SUBJECT, pub, priv);
  const subs: Sub[] = (state.subscriptions || []).slice(0, 20);
  const send = async (item: Item) => {
    const payload = JSON.stringify({ title: "DZOFT · " + item.title, body: item.body, url: safeUrl(item.url), tag: item.tag || "dzoft" });
    let ok = false; const gone: string[] = [], okEndpoints: string[] = [];
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 24 * 3600, urgency: "high" });
        ok = true; okEndpoints.push(s.endpoint);
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) gone.push(s.endpoint); // this device no longer exists
      }
    }));
    return { ok, gone, okEndpoints };
  };

  if (action === "test") {
    if (!subs.length) return json({ error: "no_device" }, 400);
    const r = await send({ id: 0, title: "Test", body: "Les notifications marchent sur cet appareil.", url: "index.html", tag: "dzoft-test" });
    await db.rpc("owner_push_done", { p_sent: [], p_failed: [], p_gone: r.gone, p_ok: r.okEndpoints });
    return json({ ok: r.ok, devices: subs.length - r.gone.length });
  }
  if (action === "deliver") {
    const sent: number[] = [], failed: number[] = [], gone = new Set<string>(), ok = new Set<string>();
    if (subs.length) for (const item of (state.pending || []) as Item[]) {
      const r = await send(item);
      (r.ok ? sent : failed).push(item.id);
      r.gone.forEach((g) => gone.add(g)); r.okEndpoints.forEach((o) => ok.add(o));
    }
    await db.rpc("owner_push_done", { p_sent: sent, p_failed: failed, p_gone: [...gone], p_ok: [...ok] });
    return json({ ok: true, sent: sent.length, failed: failed.length });
  }
  return json({ error: "unknown_action" }, 400);
});

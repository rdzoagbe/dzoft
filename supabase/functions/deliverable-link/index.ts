// Signed link to a deliverable (17 Dec 2026), e.g. a presentation video, or a flyer (PDF or image) since 21 Dec 2026. Reached with the client's account session,
// the client's secret link (portal token) or the owner's session. The preview can be watched at once; the final file
// is given only once the chosen invoice is paid (marked paid, or confirmed receipts reaching its amount), or at once
// when no invoice was chosen. Files live under u/livrables/ in the private bucket, which no client can read directly.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function settled(invoices: any[], receipts: any[], id: string) {
  const inv = (invoices || []).find((x: any) => x && x.id === id);
  if (!inv) return false;
  if (inv.paid === true) return true;
  const amt = Number(inv.amt);
  const got = (receipts || []).filter((r: any) => r.invoice_id === id).reduce((n: number, r: any) => n + Number(r.amount || 0), 0);
  return Number.isFinite(amt) && amt > 0 && got >= amt;
}
export function fileName(title: string, path = "") {
  const base = String(title || "livrable").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const ext = (/\.(mp4|pdf|png|jpe?g)$/i.exec(String(path)) || [, "mp4"])[1].toLowerCase();
  return (base || "livrable") + "." + ext;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "méthode non autorisée" }, 405);
  const raw = await req.text();
  if (raw.length > 4096) return json({ error: "requête trop longue" }, 413);
  let b: any;
  try { b = JSON.parse(raw); } catch { return json({ error: "JSON invalide" }, 400); }
  if (!b || typeof b !== "object" || !UUID.test(String(b.quote_id || "")) || typeof b.id !== "string" || !["preview", "final"].includes(b.kind)) return json({ error: "données invalides" }, 400);
  const en = b.lang === "en", t = (fr: string, english: string) => (en ? english : fr);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Who is asking: the owner, a signed-in client, or a client's secret link (only for records without an account).
  let clientId: string | null = null, owner = false;
  if (b.token) {
    if (!UUID.test(String(b.token))) return json({ error: t("accès refusé", "access denied") }, 403);
    const r = await db.from("clients").select("id").eq("portal_token", b.token).is("user_id", null).maybeSingle();
    clientId = r.data?.id || null;
  } else {
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: who } = await db.auth.getUser(jwt);
    const u = who?.user;
    if (u?.app_metadata?.dzoft_owner === true) owner = true;
    else if (u && u.email_confirmed_at) {
      const r = await db.from("clients").select("id").eq("user_id", u.id).maybeSingle();
      clientId = r.data?.id || null;
    }
  }
  if (!owner && !clientId) return json({ error: t("accès refusé : reconnectez-vous", "access denied: please sign in again") }, 403);

  const { data: q } = await db.from("quotes").select("id,client_id,shared,deleted_at,invoices,deliverables").eq("id", b.quote_id).maybeSingle();
  if (!q || q.deleted_at || (!owner && (q.client_id !== clientId || !q.shared))) return json({ error: t("projet introuvable", "project not found") }, 404);
  const d = (q.deliverables || []).find((x: any) => x && x.id === b.id);
  const path = d ? String(b.kind === "final" ? d.final || "" : d.preview || "") : "";
  if (!d || !path.startsWith("u/livrables/") || path.includes("..")) return json({ error: t("fichier introuvable", "file not found") }, 404);

  if (b.kind === "final" && !owner && d.inv) {
    const { data: receipts } = await db.from("project_receipts").select("invoice_id,amount").eq("quote_id", q.id);
    if (!settled(q.invoices || [], receipts || [], String(d.inv))) {
      const num = (q.invoices || []).find((x: any) => x && x.id === d.inv)?.num || "";
      return json({ error: t("Téléchargement disponible après le règlement de la facture" + (num ? " n° " + num : ""), "Download available once invoice" + (num ? " " + num : "") + " is paid"), locked: true }, 402);
    }
  }
  const options = b.kind === "final" ? { download: fileName(d.t, path) } : undefined;
  const { data: signed, error } = await db.storage.from("client-files").createSignedUrl(path, b.kind === "final" ? 600 : 3600, options);
  if (error || !signed?.signedUrl) return json({ error: t("lien indisponible, réessayez", "link unavailable, please try again") }, 502);
  return json({ url: signed.signedUrl });
});

// Invoice e-mail with its PDF attached (23 Dec 2026, Roland's request). Owner only, second factor required.
// The text is the one Roland read in the window; the invoice, its number and its PDF always come from the stored records.
// Roland gets a hidden copy. Each send is written in public.notifications (kind « invoice_email »).
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
const MAX_PDF = 7 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAIL = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;
// Roland's text as HTML: line breaks kept, only links to the client area become clickable.
export function messageHtml(text: string) {
  return esc(text).replace(/https:\/\/dzoft\.com\/[^\s<]*/g, u => `<a href="${u}" style="color:#3448D6">${u}</a>`).replace(/\r?\n/g, "<br>");
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "POST requis" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user || user.app_metadata?.dzoft_owner !== true) return reply({ error: "Accès administrateur requis" }, 403);
    const caller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
    const { data: owner, error: ownerError } = await caller.rpc("is_owner");
    if (ownerError || owner !== true) return reply({ error: "Session administrateur expirée : reconnectez-vous" }, 403);
    const raw = await req.text();
    if (raw.length > 20000) return reply({ error: "Requête trop longue" }, 413);
    const b = JSON.parse(raw);
    const to = String(b.to || "").trim(), subject = String(b.subject || "").replace(/[\r\n]+/g, " ").trim(), text = String(b.message || "").trim();
    if (!UUID.test(String(b.quote_id || "")) || !b.invoice_id || !UUID.test(String(b.request_key || ""))) return reply({ error: "Demande incomplète" }, 400);
    if (to.length > 254 || !MAIL.test(to)) return reply({ error: "Vérifiez l’adresse e-mail du client." }, 400);
    if (!subject || subject.length > 240 || !text || text.length > 6000) return reply({ error: "Renseignez l’objet et le message (6 000 caractères maximum)." }, 400);
    const { data: q, error: qe } = await db.from("quotes").select("id,client_id,accepted_at,deleted_at,invoices").eq("id", b.quote_id).maybeSingle();
    if (qe) throw qe;
    if (!q || !q.accepted_at || q.deleted_at) return reply({ error: "Projet introuvable." }, 404);
    const { data: c, error: ce } = await db.from("clients").select("id,nom,user_id").eq("id", q.client_id).maybeSingle();
    if (ce) throw ce;
    const inv = (Array.isArray(q.invoices) ? q.invoices : []).find((x: any) => String(x?.id) === String(b.invoice_id));
    const path = String(inv?.file || "");
    if (!c?.user_id || !inv?.num || !path.startsWith(`u/${c.user_id}/factures/${q.id}/`) || path.includes("..") || !/\.pdf$/i.test(path)) return reply({ error: "Le PDF archivé de cette facture est introuvable. Rien n’a été envoyé." }, 409);
    const key = Deno.env.get("BREVO_API_KEY");
    if (!key) return reply({ error: "Service e-mail non configuré" }, 503);
    // The PDF is checked before anything is written or sent: never an e-mail that announces a missing attachment.
    const { data: file, error: fe } = await db.storage.from("client-files").download(path);
    if (fe || !file) return reply({ error: "Le PDF n’a pas pu être lu. Rien n’a été envoyé." }, 502);
    if (file.size > MAX_PDF) return reply({ error: "Le PDF dépasse 7 Mo. Rien n’a été envoyé." }, 413);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") return reply({ error: "Le fichier archivé n’est pas un PDF valide. Rien n’a été envoyé." }, 409);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    // One row per press of « Envoyer » (its key is the row's id): a double click or a retry can never send twice.
    const ref = `invoice:${q.id}:${inv.id}:email`;
    const { error: reserve } = await db.from("notifications").insert({ id: b.request_key, client_id: c.id, quote_id: q.id, kind: "invoice_email", ref, recipient: to, ok: false, error: "Envoi en cours : résultat à vérifier" });
    if (reserve) return reply({ error: "Cet envoi a déjà été demandé, ou le journal est indisponible. Vérifiez l’état sous la facture avant de recommencer." }, 409);
    const sender = Deno.env.get("SENDER_EMAIL") || "roland.dzoagbe@hotmail.com";
    let refused = "";
    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST", headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          sender: { name: "Roland · DZOFT", email: sender }, replyTo: { name: "Roland Dzoagbe", email: sender },
          to: [{ email: to, name: c.nom || undefined }], ...(to.toLowerCase() === sender.toLowerCase() ? {} : { bcc: [{ email: sender, name: "Roland Dzoagbe" }] }),
          subject, textContent: text,
          htmlContent: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0B1020;line-height:1.6">${messageHtml(text)}</div>`,
          attachment: [{ name: `${String(inv.num).replace(/[^\w.-]/g, "_").slice(0, 100)}.pdf`, content: btoa(binary) }],
          headers: { IdempotencyKey: b.request_key }, tags: ["dzoft-invoice"],
        }),
      });
      if (!response.ok) refused = `Envoi refusé par Brevo (${response.status})`;
    } catch {
      await db.from("notifications").update({ error: "Réponse de Brevo non reçue : envoi à vérifier" }).eq("id", b.request_key);
      return reply({ error: "Pas de réponse du service d’e-mail : le message est peut-être parti. Regardez votre copie avant de recommencer." }, 502);
    }
    if (refused) {
      await db.from("notifications").update({ error: refused }).eq("id", b.request_key);
      return reply({ error: refused + ". Rien n’a été envoyé." }, 502);
    }
    const { error: logged } = await db.from("notifications").update({ ok: true, error: null }).eq("id", b.request_key);
    return reply({ ok: true, to, logged: !logged });
  } catch { return reply({ error: "L’envoi n’a pas pu être traité. Rien n’est confirmé : regardez votre copie avant de recommencer." }, 500); }
});

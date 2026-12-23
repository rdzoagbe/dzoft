// Owner-only payment reminders. Recipient, amount and attachment come from stored records.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
export function eligible(q: any, inv: any) {
  return !!(q && q.shared && q.accepted_at && !q.deleted_at && inv?.id && inv.num && !inv.paid && !inv.payment_reported_at && Number.isFinite(Number(inv.amt)) && Number(inv.amt) > 0);
}
export function phone(value: unknown) {
  let p = String(value || "").replace(/[\s().-]/g, "");
  if (/^0[67]\d{8}$/.test(p)) p = "33" + p.slice(1);
  p = p.replace(/^00/, "").replace(/^\+/, "");
  return /^[1-9]\d{7,14}$/.test(p) ? p : "";
}
// Reminder for the balance invoice (15 Dec 2026, wording chosen by Roland). Every detail comes from the client's own
// records: name, quote, invoice, amount, the payment line and the corrections period of the accepted quote, and the date
// of the "live" step when it is ticked. Nothing is promised that the accepted quote and terms do not already say.
export function correctionsEnd(liveDate: unknown, months: number) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(liveDate || ""));
  if (!m || !(months > 0)) return null;
  const y = Number(m[1]), mo = Number(m[2]) - 1 + months, d = Number(m[3]);
  const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(d, last)));
}
// Archived PDF of an invoice, only from the client's own private folder; "" when there is none (then the text never announces one).
export function invoicePdf(q: any, c: any, inv: any) {
  const path = String(inv?.file || "");
  return c?.user_id && path.startsWith(`u/${c.user_id}/factures/${q.id}/`) && !path.includes("..") && /\.pdf$/i.test(path) ? path : "";
}
// Where the invoice is (23 Dec 2026, Roland: the PDF goes with the message, the client area is the second way to find it).
export function whereInvoice(pdf: boolean, link: string, english: boolean, gap: string) {
  if (english) return pdf ? `The invoice is attached as a PDF. You can also find it in your client area, with the payment instructions:${gap}${link}` : `You can view the invoice and the payment instructions here:${gap}${link}`;
  return pdf ? `La facture est en pièce jointe (PDF). Vous pouvez aussi la retrouver dans votre espace client, avec les informations de paiement :${gap}${link}` : `Vous pouvez consulter la facture et les informations de paiement ici :${gap}${link}`;
}
export function balanceMessage(o: {pdf: boolean; name: string; quote: string; label: string; number: string; amount: string; partial: boolean; link: string; pay: string; fix: string; live: unknown; delivered: boolean; english: boolean}) {
  const months = Number((/(\d+)\s*mois/i.exec(o.fix || "") || [])[1] || 0);
  const end = correctionsEnd(o.live, months);
  const day = end ? end.toLocaleDateString(o.english ? "en-GB" : "fr-FR", {day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}) : "";
  const onDelivery = /solde à la livraison/i.test(o.pay || "");
  if (o.english) {
    const period = months ? `for ${months === 1 ? "one month" : months + " months"} after delivery${day ? ", until " + day : ""}` : "during the corrections period stated on your quote";
    return `Hello ${o.name},\n\n${o.delivered ? "Your project is now live. " : ""}As agreed on quote ${o.quote}, which you signed${onDelivery ? " (balance due on delivery)" : ""}, invoice ${o.number} remains to be paid${o.partial ? `, with ${o.amount} still due` : `, for ${o.amount}`}.\n\n${whereInvoice(o.pdf, o.link, true, "\n")}\n\nAs soon as the payment is received, I hand over the whole project: login details, source code and transfer of rights, in line with our terms and conditions.\n\nTwo reminders for what comes next:\n– Corrections: ${period}, any defect compared with the quote is fixed free of charge, as stated on your quote.\n– New requests: any consultation or change outside the quote is covered by an additional quote. Once that quote is accepted, it is payable in full on receipt of the invoice, before the work starts.\n\nIf you have already sent the payment, please let me know.\n\nBest wishes,\nRoland — DZOFT`;
  }
  const label = /^facture/i.test(o.label || "") ? "la " + o.label.charAt(0).toLowerCase() + o.label.slice(1) : "la facture";
  const period = months ? `pendant ${months === 1 ? "un mois" : months + " mois"} après la livraison${day ? ", soit jusqu’au " + day : ""}` : "pendant la période de corrections indiquée sur votre devis";
  return `Bonjour ${o.name},\n\n${o.delivered ? "Votre projet est maintenant en production. " : ""}Comme prévu sur le devis ${o.quote} que vous avez signé${onDelivery ? " (« solde à la livraison »)" : ""}, il reste à régler ${label} n° ${o.number}${o.partial ? `, sur laquelle il reste ${o.amount} à payer` : `, d’un montant de ${o.amount}`}.\n\n${whereInvoice(o.pdf, o.link, false, "\n")}\n\nDès réception du règlement, je vous remets l’ensemble du projet : identifiants, code source et cession des droits, conformément à nos conditions générales.\n\nPour la suite, deux rappels :\n– Corrections : ${period}, tout défaut par rapport au devis est corrigé gratuitement, comme indiqué sur votre devis.\n– Nouvelles demandes : toute consultation ou modification qui sort du devis fait l’objet d’un devis complémentaire. Une fois ce devis accepté, il est à régler en totalité à réception de la facture, avant le début des travaux.\n\nSi vous avez déjà effectué le règlement, merci de me le signaler.\n\nÀ bientôt,\nRoland — DZOFT`;
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({error:"POST requis"},405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth:{persistSession:false}});
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const {data:{user}} = await db.auth.getUser(token);
    if (!user || user.app_metadata?.dzoft_owner !== true) return reply({error:"Accès administrateur requis"},403);
    const caller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
    const {data: owner, error: ownerError} = await caller.rpc("is_owner");
    if (ownerError || owner !== true) return reply({error:"Session administrateur expirée : reconnectez-vous"},403);
    const raw = await req.text();
    if (raw.length > 8000) return reply({error:"Requête trop longue"},413);
    const b = JSON.parse(raw);
    if (!["preview","email","whatsapp"].includes(b.action)) return reply({error:"Action inconnue"},400);
    const {data:q,error:qe} = await db.from("quotes").select("id,numero,client_id,shared,accepted_at,deleted_at,invoices,steps,accepted_total,accepted_data").eq("id",b.quote_id).maybeSingle();
    if (qe || !q || !q.shared || !q.accepted_at || q.deleted_at) return reply({error:"Le devis doit être accepté et visible dans l’espace client."},409);
    const {data:c,error:ce} = await db.from("clients").select("id,nom,email,contact,phone,user_id,lang").eq("id",q.client_id).maybeSingle();
    if (ce || !c) return reply({error:"Client introuvable"},404);
    // Message language: as chosen in the reminder window, otherwise the language saved by the client.
    const english = b.lang === "en" || b.lang === "fr" ? b.lang === "en" : c.lang === "en";
    const {data:receipts,error:receiptError} = await db.from("project_receipts").select("invoice_id,amount").eq("quote_id",q.id);
    if (receiptError) throw receiptError;
    const invoices = (q.invoices || []).map((x:any) => {
      const received = (receipts || []).filter((r:any)=>r.invoice_id===x.id).reduce((n:number,r:any)=>n+Math.round(Number(r.amount)*100),0);
      return {...x,amt:Math.max(0,Math.round(Number(x.amt)*100)-received)/100,partial:received>0};
    }).filter((x:any) => eligible(q,x));
    let depositOnly = false;
    if (!(q.invoices || []).length && (!b.invoice_id || b.invoice_id === 'deposit')) {
      const percent = Number(q.accepted_data?.f?.deppct), total = Number(q.accepted_total);
      const received = (q.steps || []).some((step:any) => step.k === 'deposit' && step.done);
      if (!received && percent > 0 && percent <= 100 && total > 0) {
        depositOnly = true;
        invoices.push({id:'deposit',num:q.numero,n:english?'Project deposit':'Acompte du projet',amt:Math.round(total*percent)/100});
      }
    }
    const inv = invoices.find((x:any) => x.id === b.invoice_id) || (!b.invoice_id ? invoices[0] : null);
    if (!inv) return reply({error:"Ajoutez d’abord une facture impayée avec son numéro officiel et son montant dans la fiche projet."},409);
    const to = [c.email,c.contact].map(x=>String(x||"").trim()).find(x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x)) || "";
    const link = "https://dzoft.com/espace/?projet=" + encodeURIComponent(q.id) + (depositOnly ? "" : "&facture=" + encodeURIComponent(inv.id));
    const amount = Number(inv.amt).toLocaleString(english ? "en-GB" : "fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2}) + " €";
    // Delivery date: the dated "live" step of the project; the owner may give it in the reminder window when the step is not dated yet.
    const liveStep = (q.steps || []).find((step:any) => step.k === 'live' && step.done);
    const recorded = /^\d{4}-\d{2}-\d{2}$/.test(String(liveStep?.d || "")) ? String(liveStep.d) : "";
    const typed = /^\d{4}-\d{2}-\d{2}$/.test(String(b.delivered || "")) && !isNaN(Date.parse(String(b.delivered))) ? String(b.delivered) : "";
    const delivery = typed || recorded;
    const pdf = depositOnly ? "" : invoicePdf(q, c, inv);
    const message = !depositOnly && inv.basis === 'final' ? balanceMessage({pdf:!!pdf,name:String(c.nom || "").trim(),quote:q.numero,label:String(inv.n || ""),number:inv.num,amount,partial:!!inv.partial,link,pay:String(q.accepted_data?.f?.pay || ""),fix:String(q.accepted_data?.f?.fix || ""),live:delivery,delivered:!!(liveStep || delivery),english}) : depositOnly ? (english ? `Hello ${c.nom || ""}, thank you for accepting quote ${q.numero}. The deposit of ${amount} is now due so I can start your project. You can find the payment instructions here: ${link}\nIf you have already sent the transfer, please let me know.\nBest wishes, Roland — DZOFT` : `Bonjour ${c.nom || ""}, merci d’avoir accepté le devis ${q.numero}. L’acompte de ${amount} est maintenant à régler pour que je puisse démarrer votre projet. Vous trouverez les informations de paiement ici : ${link}\nSi vous avez déjà effectué le virement, merci de me le signaler.\nÀ bientôt, Roland — DZOFT`) : english ? `Hello ${c.nom || ""}, a friendly reminder about invoice ${inv.num}, with ${amount} remaining, relating to your accepted quote ${q.numero}. ${whereInvoice(!!pdf, link, true, " ")}\nIf you have already sent the payment, please let me know.\nBest wishes, Roland — DZOFT` : `Bonjour ${c.nom || ""}, petit rappel concernant ${inv.n || "la facture"} n° ${inv.num}, avec un reste à régler de ${amount}, pour le devis ${q.numero} que vous avez accepté. ${whereInvoice(!!pdf, link, false, " ")}\nSi vous avez déjà effectué le règlement, merci de me le signaler.\nÀ bientôt, Roland — DZOFT`;
    const ref = `payment:${q.id}:${inv.id}:${b.action}`;
    if (b.action === "preview") {
      const {data:history,error} = await db.from("notifications").select("kind,created_at,ok,error,recipient").eq("quote_id",q.id).like("ref",`payment:${q.id}:${inv.id}:%`).order("created_at",{ascending:false}).limit(8);
      if(error) throw error;
      return reply({lang:english?"en":"fr",deposit_only:depositOnly,invoice_id:inv.id,client:c.nom,email:to,phone:phone(c.phone) || phone(c.contact),amount,number:inv.num,message,link,balance:!depositOnly && inv.basis === 'final',delivery,delivery_recorded:!!recorded,has_pdf:!!pdf,pdf:pdf?{path:pdf,name:`${String(inv.num).replace(/[^\w.-]/g,"_").slice(0,100)}.pdf`}:null,invoices:invoices.map((x:any)=>({id:x.id,label:`${x.num} · ${x.n || "Facture"} · ${x.amt} €`})),history});
    }
    // Optional second address, typed by the owner in the reminder window (e-mail only): one copy, never the main address again.
    const cc = b.action === "email" ? String(b.cc || "").trim() : "";
    if (cc && (cc.length > 254 || !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(cc))) return reply({error:"Adresse en copie invalide."},400);
    if (cc && cc.toLowerCase() === to.toLowerCase()) return reply({error:"L’adresse en copie est déjà le destinataire principal."},400);
    const recipient = b.action === "email" ? (to && cc ? `${to}, copie : ${cc}` : to) : phone(b.phone || c.phone || c.contact);
    if (!recipient) return reply({error:b.action === "email" ? "Ajoutez l’adresse e-mail à la fiche client." : "Saisissez un numéro WhatsApp valide avec indicatif international."},400);
    const text = String(b.message || message).trim();
    if (!text || text.length > 3000) return reply({error:"Message requis, 3 000 caractères maximum."},400);
    const since = new Date(Date.now()-30*60000).toISOString();
    const {data:recent,error:re} = await db.from("notifications").select("id").eq("ref",ref).gte("created_at",since).limit(1);
    if(re) throw re;
    if(recent?.length) return reply({error:"Une relance a déjà été préparée ou envoyée par ce canal dans les 30 dernières minutes. Vérifiez l’historique avant de recommencer."},409);
    // A deterministic reservation also stops concurrent sends in the same time window.
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ref+":"+Math.floor(Date.now()/1800000))));
    digest[6]=(digest[6]&15)|64; digest[8]=(digest[8]&63)|128;
    const hex=Array.from(digest.slice(0,16),x=>x.toString(16).padStart(2,"0")).join("");
    const id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
    const {error:reserve} = await db.from("notifications").insert({id,client_id:c.id,quote_id:q.id,kind:"payment_"+b.action,ref,recipient,ok:false,error:"Traitement en cours — résultat à vérifier"});
    if(reserve) return reply({error:"Relance déjà en cours ou journal indisponible."},409);
    try {
      if(b.action === "whatsapp") {
        const {error} = await db.from("notifications").update({ok:true,error:"Message préparé : envoi à confirmer dans WhatsApp"}).eq("id",id);
        if(error) throw error;
        // A number typed in the window is kept on the client record when it has none (16 Dec 2026): typed once.
        const typedPhone = String(b.phone || "").trim();
        if (!String(c.phone || "").trim() && phone(typedPhone) && typedPhone.length <= 40) await db.from("clients").update({phone:typedPhone}).eq("id",c.id);
        return reply({ok:true,url:"https://wa.me/"+recipient+"?text="+encodeURIComponent(text),status:"prepared"});
      }
      const key=Deno.env.get("BREVO_API_KEY"); if(!key) throw new Error("Service e-mail non configuré");
      const attachment=[];
      if(b.attach_pdf === true) {
        if(!pdf) throw new Error("PDF privé indisponible");
        const {data:file,error}=await db.storage.from("client-files").download(pdf);
        if(error || !file || file.size>7340032) throw new Error("PDF indisponible ou supérieur à 7 Mo");
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-") throw new Error("PDF invalide");
        let binary=""; for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        attachment.push({name:String(inv.fileName||"facture.pdf").replace(/[\\/:*?"<>|\r\n]/g,"_").slice(0,120),content:btoa(binary)});
      }
      const sender=Deno.env.get("SENDER_EMAIL")||"roland.dzoagbe@hotmail.com";
      const response=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":key,"Content-Type":"application/json"},body:JSON.stringify({sender:{name:"Roland · DZOFT",email:sender},replyTo:{name:"Roland Dzoagbe",email:sender},to:[{email:to,name:c.nom}],...(cc?{cc:[{email:cc,name:c.nom}]}:{}),subject:`${depositOnly ? (english ? "Deposit to start your project" : "Acompte pour démarrer votre projet") : (english ? "Payment reminder" : "Rappel de paiement")} · ${inv.num} · DZOFT`,textContent:text+"\n"+link,htmlContent:`<div style="font-family:Arial;max-width:560px;margin:auto"><h2>${depositOnly ? (english ? "Deposit to start your project" : "Acompte pour démarrer votre projet") : (english ? "Payment reminder" : "Rappel de paiement")}</h2><p style="white-space:pre-wrap">${esc(text)}</p><p><a href="${esc(link)}" style="display:inline-block;background:#4361ee;color:white;padding:14px 20px;border-radius:10px">${depositOnly ? (english ? "View payment instructions" : "Voir les informations de paiement") : (english ? "View invoice and pay" : "Consulter la facture et payer")}</a></p></div>`,...(attachment.length?{attachment}:{})})});
      if(!response.ok) throw new Error(`Envoi refusé par Brevo (${response.status})`);
      const {error:logged}=await db.from("notifications").update({ok:true,error:null}).eq("id",id);
      return reply({ok:true,status:"accepted",warning:logged?"E-mail accepté par Brevo, mais journal non mis à jour.":null});
    } catch(error) {
      await db.from("notifications").update({ok:false,error:String((error as Error).message).slice(0,300)}).eq("id",id);
      return reply({error:(error as Error).message},502);
    }
  } catch { return reply({error:"Impossible de traiter la relance. Aucun nouvel envoi automatique ne sera tenté."},500); }
});

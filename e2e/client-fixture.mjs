// Invented client used by browser tests of the client area. No real data: fake name, fake amounts, .invalid address.
export const TOKEN='11111111-2222-4333-8444-555555555555';
const Q='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
export const D={
 email:'camille@exemple.invalid',lang:'fr',
 client:{id:'c1',nom:'Camille Martin',entreprise:'Atelier Exemple',contact:'camille@exemple.invalid',phone:'0600000000'},
 quotes:[{id:Q,numero:'D-2026-900',status:'accepté',total:1500,accepted_at:'2026-11-01T10:00:00Z',accepted_name:'Camille Martin',accepted_method:'code',accepted_terms:'2026-10',
  data:{f:{valid:'2026-11-30',pay:'50 % à la commande, solde à la livraison',fix:'Gratuites pendant 1 mois après la livraison'},lines:[{h:1,l:'Application mobile'},{l:'Écran de réservation',q:1,p:900},{l:'Comptes utilisateurs',q:1,p:600}]},
  steps:[{t:'Devis accepté',done:true,d:'2026-11-01'},{t:'Acompte reçu',done:true,d:'2026-11-04'},{t:'Maquettes',done:false,ask:true,s:'Merci de regarder et valider'},{t:'Réalisation',done:false},{t:'Mise en ligne',done:false},{t:'Remise des accès et solde',done:false}],
  invoices:[{id:'i1',n:'Facture d’acompte',num:'F-2026-0901',amt:'450.00',issuedOn:'2026-11-04',paid:true,basis:'deposit'},{id:'i3',n:'Facture de solde',num:'F-2026-0903',amt:'700.00',issuedOn:'2026-12-10',paid:false,basis:'final'}],
  docs:[{n:'charte-graphique.pdf',u:'#'}],env:{},care:{on:false},note:''}],
 messages:[{id:'m1',author:'moi',body:'Bonjour, les maquettes sont prêtes : vous pouvez les regarder dans votre espace.',at:'2026-12-12T10:02:00Z',read_at:null},{id:'m2',author:'client',body:'Parfait, merci.',at:'2026-12-12T10:05:00Z',read_at:null}],
 requests:[],payment:{},exec:null};
export const TRACK={total:1500,received:450,remaining:1050,receipts:[{id:'r1',amount:450,received_on:'2026-11-04',method:'virement',invoice_id:'i1'}],credit_notes:[],updates:[{id:'u1',category:'Comptes',status:'Construit',summary:'Les comptes utilisateurs sont prêts.',created_at:'2026-12-02T09:00:00Z'}],legacy:0};
export async function mount(ctx){
 await ctx.route('https://*.supabase.co/**',async r=>{const u=new URL(r.request().url()),n=u.pathname.split('/').pop();
  if(n==='portal_get')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(D)});
  if(/project_tracking$/.test(n))return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(TRACK)});
  return r.fulfill({status:200,contentType:'application/json',body:'[]'});});
 await ctx.addInitScript(t=>{try{localStorage.setItem('rd-espace',t)}catch(e){}},TOKEN);
}

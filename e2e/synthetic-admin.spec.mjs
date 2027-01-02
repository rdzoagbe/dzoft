import {test,expect} from '@playwright/test';

// Next quote numero after the 2026 fixtures (011/012/013): numbering resets
// each year, so in 2027+ the prepared draft is D-<year>-001, not D-2026-014.
const NEXT_QUOTE_NUMERO='D-'+new Date().getFullYear()+'-'+(new Date().getFullYear()===2026?'014':'001');

// A fake, in-memory owner and quote. This suite never signs into Supabase,
// never reads the client's actual notes, never writes payments or sends an email.
const syntheticSb = `
(function(){
 window.__syntheticCalls=[];window.__syntheticVersion='20261114-debug';
 window.__syntheticUnhandled=[];window.addEventListener('unhandledrejection',e=>window.__syntheticUnhandled.push(String(e.reason?.message||e.reason||'unknown').slice(0,180)));
 const qid='0f1e2d3c-4b5a-4697-8877-665544332211';
 const now=new Date().toISOString();
 const quote={
  id:qid,numero:'D-SYNTHETIC-001',client_id:'fictional-client',
  accepted_at:now,accepted_total:1500,total:1500,status:'accepté',
  shared:true,invoices:[],steps:[],journal:[{d:now.slice(0,10),k:'fait',t:'Synthetic journal check'}],
  care:{},env:{},data:{f:{delay:'',pay:'',fix:'',notes:''}},github_repo:'example-owner/example-repo'
 };
 // One project page (17 Nov 2026): signed scope, one signed extra and one proposal still awaiting the client.
 const summaryFixture=location.search.includes('summaryFixture=1');
 // quoteDraft: a quote never sent nor signed (23 Dec 2026, delete button of the quote editor).
 if(location.search.includes('quoteDraft=1'))Object.assign(quote,{accepted_at:null,accepted_total:null,status:'brouillon',shared:false});
 window.__syntheticQuote=quote;
 // featureFixture: a saved feature list, to check « client informed » from the Messages screen.
 if(location.search.includes('featureFixture=1'))quote.feature_progress={items:[{id:'f1',t:'Connexion',s:'built'},{id:'f2',t:'Profil',s:'planned'}]};
 if(summaryFixture)quote.accepted_data={f:{num:'D-SYNTHETIC-001'},lines:[{l:'Application web installable',q:1,p:1200},{l:'Comptes utilisateurs',q:1,p:300}]};
 if(location.search.includes('invoiceFixture=1')){
    quote.invoices=[
      {id:'paid-cash',n:'Facture d’acompte',num:'F-2026-0001',amt:450,basis:'receipt',generatedByDzoft:true,paid:true,issuedOn:'2026-11-04',file:'u/fictional/450.pdf',fileName:'F-2026-0001.pdf',fileSize:15500},
      {id:'paid-transfer',n:'Facture d’acompte',num:'F-2026-0002',amt:350,basis:'receipt',generatedByDzoft:true,paid:true,issuedOn:'2026-11-14',file:'u/fictional/350.pdf',fileName:'F-2026-0002.pdf',fileSize:15500},
      {id:'unpaid-final',n:'Facture de solde',num:'F-2026-0003',amt:700,basis:'final',generatedByDzoft:true,paid:false,issuedOn:'2026-11-15',file:'u/fictional/700.pdf',fileName:'F-2026-0003.pdf',fileSize:15500}
    ];
  }
  const client={id:'fictional-client',nom:'Synthetic Test Customer',email:'demo@example.invalid',
  entreprise:'Example Ltd',contact:'demo@example.invalid',user_id:null,portal_token:'synthetic'};
  // phoneFixture: the client record has its own phone (16 Dec 2026); its « contact » stays an e-mail.
  if(location.search.includes('phoneFixture=1'))client.phone='+33 6 98 76 54 32';
 const work=[{
  id:'synthetic-work-1',title:'GitHub · Venue QR codes (To verify)',status:'review',category:'venue',
  source_date:now.slice(0,10),source_group:'qr',created_at:now,published_at:null
 },{
  id:'synthetic-work-2',title:'Synthetic interface review',status:'working',category:'design',
  source_date:null,source_group:null,created_at:now,published_at:null
 }];
 const user={id:'owner-synthetic',email:'owner@example.invalid',app_metadata:{dzoft_owner:true},factors:[]};
 window.RDsb={
  ADMIN:location.origin+'/admin/',PORTAL:location.origin+'/espace/',
  session:()=>({access_token:'synthetic-test-only',user}),
  me:()=>Promise.resolve(user),
  fromUrl:()=>null,
  aal:()=> 'aal2',mfaFresh:()=>true,
  mfa:{passkey:{supported:()=>false},challenge:()=>Promise.reject('disabled'),verify:()=>Promise.reject('disabled')},
  select:async (table,query)=>{window.__syntheticCalls.push('select:'+table);
   // prepareFixture (23 Dec 2026): a finished signed project with invented contact details, a signed one in progress, and a
   // video draft without its title line, linked to the first. Drafts created by the test are kept in memory.
   // withdrawFixture (23 Dec 2026): the client of the project withdrew online.
   if(table==='contract_withdrawals'&&location.search.includes('withdrawFixture=1')){window.__wd=window.__wd||[{id:'wd1',quote_id:'0f1e2d3c-4b5a-4697-8877-665544332211',client_id:'fictional-client',contract_ref:'D-2026-010',name:'Camille Exemple',email:'c@example.invalid',signed_at:'2026-12-20T10:00:00Z',declared_at:'2026-12-23T17:05:00Z',early_start:true,handled_at:null}];return window.__wd.filter(w=>!/handled_at=is.null/.test(query||'')||!w.handled_at);}
   if(location.search.includes('prepareFixture=1')){
    if(table==='quotes'){
     window.__pq=window.__pq||[
      {id:'11111111-1111-4111-8111-111111111111',numero:'D-2026-011',client_id:'fictional-client',status:'accepté',shared:true,accepted_at:'2026-11-02T10:00:00Z',accepted_total:1500,total:1500,created_at:'2026-11-01',steps:[{t:'Mise en ligne',done:true}],invoices:[],journal:[],
       data:{lines:[]},accepted_data:{f:{myaddr:'1 rue Inventée, 75000 Paris',cname:'Camille Exemple',caddr:'2 rue Fictive, 75000 Paris',ccontact:'camille.75@example.com',desc:'Application pour Camille Exemple : les clients du Café Inventé scannent un QR code et échangent des messages. Appeler au 06 11 22 33 44.\\n\\nBudget indiqué : 1500 €'},
        lines:[{h:1,l:'Application mobile iPhone et Android'},{l:'Conception des écrans',q:1,p:500},{l:'Comptes utilisateurs',q:1,p:1000}]}},
      {id:'22222222-2222-4222-8222-222222222222',numero:'D-2026-012',client_id:'fictional-client',status:'accepté',shared:true,accepted_at:'2026-12-01T10:00:00Z',total:600,created_at:'2026-11-30',steps:[{t:'Maquettes',done:false}],data:{f:{},lines:[{h:1,l:'Site vitrine'},{l:'Pages',q:1,p:600}]}},
      {id:'33333333-3333-4333-8333-333333333333',numero:'D-2026-013',client_id:'fictional-client',status:'brouillon',shared:false,accepted_at:null,total:550,created_at:'2026-12-20',source_quote_id:'11111111-1111-4111-8111-111111111111',steps:[],data:{f:{},lines:[{l:'Script',q:1,p:100},{l:'Animation et montage',q:1,p:300},{l:'Musique libre de droits et deux séries de corrections',q:1,p:50},{l:'Version verticale (Instagram, TikTok, Stories)',q:1,p:100}]}}];
     const m=/[?&]?id=eq\\.([^&]+)/.exec(query||'');return JSON.parse(JSON.stringify(m?window.__pq.filter(x=>x.id===decodeURIComponent(m[1])):/deleted_at=is.null/.test(query||'')?window.__pq.filter(x=>!x.deleted_at):window.__pq));
    }
    if(table==='clients')return [{id:'fictional-client',nom:'Camille Exemple',entreprise:'Café Inventé',email:'camille.75@example.com',phone:'+33 6 11 22 33 44',contact:'camille.75@example.com',adresse:'',user_id:null,lang:'fr'}];
    if(table==='settings')return [{id:1,payment:{},price_tiers:[],price_blocks:[{label:'Vidéo de présentation',price:450,scope:'extra',words:['video de presentation'],description:'Vidéo animée jusqu’à 30 secondes.'},{label:'Version verticale (Instagram, TikTok, Stories)',price:100,scope:'extra',words:['verticale']},{label:'Plan marketing',price:300,scope:'extra',words:['plan marketing']},{label:'Flyer recto',price:150,scope:'extra',words:['flyer']},{label:'Flyer recto verso',price:250,scope:'extra',words:['recto verso']},{label:'Gestion des réseaux sociaux',price:300,unit:'mois',scope:'extra',words:['reseaux sociaux']}]}];
   }
   if(table==='quotes'&&location.search.includes('marketingFixture=1'))return [Object.assign({},quote,{data:{lines:[{h:1,l:'Flyer recto'},{l:'Conception et mise en page',q:1,p:120}]}})];
   if(table==='quotes')return location.search.includes('twoProjects=1')?[quote,Object.assign({},quote,{id:'d1e2f3a4-0000-4000-8000-000000000002',numero:'D-SYNTHETIC-002'})]:[quote];
   // marketingFixture (21 Dec 2026): one marketing request and one quote holding a flyer line.
   if(table==='leads'&&location.search.includes('marketingFixture=1'))return [{id:'mk-lead',prenom:'Synthetic Baker',projet:'Marketing',status:'nouvelle',source:'formulaire',contact:'baker@example.invalid',created_at:'2026-12-20T09:00:00Z',
     message:'Estimation vue sur le site : À partir de 150 € (marketing : Attirer plus de clients, Mon activité actuelle ; services : Flyer recto (fichier prêt à imprimer))\\nPublic visé : familles du quartier\\nCanaux souhaités : Instagram, Flyers ou affiches\\nBudget publicitaire : Moins de 100 € par mois\\nPrécisions : Une image chaleureuse et locale.'},
     {id:'site-lead',prenom:'Synthetic Plumber',projet:'Site vitrine',status:'nouvelle',source:'formulaire',created_at:'2026-12-19T09:00:00Z',message:'Précisions : un site.'}];
   if(table==='clients')return location.search.includes('messagesFixture=1')?[client,{id:'fictional-client-2',nom:'Second Synthetic Customer',email:'second@example.invalid'}]:[client];
   // messagesFixture: two conversations, one with an unread client message on two lines; replies and « read » marks are kept in memory.
   if(table==='messages'&&location.search.includes('messagesFixture=1')){
     window.__msgs=window.__msgs||[
       {id:'m1',client_id:'fictional-client',quote_id:qid,author:'client',body:'Synthetic question\\nsecond line',created_at:'2026-12-14T09:00:00Z',read_at:null},
       {id:'m2',client_id:'fictional-client-2',quote_id:null,author:'moi',body:'Synthetic reply about invoices',created_at:'2026-12-10T10:00:00Z',read_at:null},
       {id:'m3',client_id:'fictional-client-2',quote_id:null,author:'client',body:'Synthetic older message',created_at:'2026-12-09T10:00:00Z',read_at:'2026-12-09T11:00:00Z'}];
     const one=/client_id=eq\\.([^&]+)/.exec(String(query||''));
     return window.__msgs.filter(m=>!one||m.client_id===one[1]).map(m=>Object.assign({},m)).sort((a,b)=>one?a.created_at.localeCompare(b.created_at):b.created_at.localeCompare(a.created_at));}
   // brandFixture (Phase 3 BK1): the brand-kit migration is not applied yet.
   if((table==='brand_kits'||table==='brand_assets')&&location.search.includes('brandFixture=1')){const e=new Error('relation "'+table+'" does not exist');e.code='42P01';throw e;}
   if(table==='settings')return [{id:1,google_client_id:window.__gcid||null,payment:{},default_line_price:25,price_blocks:[{label:'Page supplémentaire',price:120,words:['page']}].concat(location.search.includes('flyerCatalogue=1')?[{label:'Flyer recto',price:150,scope:'extra',words:['flyer']},{label:'Gestion des réseaux sociaux',price:300,unit:'mois',scope:'extra',words:['reseaux sociaux']}]:[]),
    price_tiers:[{key:'retouche',label:'Retouche',rule:'Moins de 30 minutes',price:10},{key:'petite',label:'Petite',rule:'Une demi-journée au plus',price:25}]}];
   // remindedDays=N: one e-mail reminder for the unpaid final invoice, N days ago.
   if(table==='notifications'&&/remindedDays=\\d+/.test(location.search)){const n=+/remindedDays=(\\d+)/.exec(location.search)[1];
     return [{quote_id:qid,kind:'payment_email',ref:'payment:'+qid+':unpaid-final:email',created_at:new Date(Date.now()-n*864e5).toISOString(),ok:true}];}
   if(table==='notifications'&&window.__mailed)return [{quote_id:qid,kind:'invoice_email',ref:'invoice:'+qid+':unpaid-final:email',created_at:now,ok:true}];
   if(table==='project_events')return [{id:'synthetic-email-event',event_type:'payment_received',summary:'Synthetic payment notification',quote_id:qid,created_at:now}];
   if(table==='email_outbox')return [
    {id:'synthetic-client-email',event_id:'synthetic-email-event',recipient_role:'client',status:'sent',delivery_status:'delivered',sent_at:now,created_at:now},
    {id:'synthetic-owner-email',event_id:'synthetic-email-event',recipient_role:'owner',status:'sent',delivery_status:'unconfirmed',sent_at:now,created_at:now}
   ];
   return [];
  },
  rpc:async(name,args)=>{window.__syntheticCalls.push('rpc:'+name);
   if(name==='owner_list_change_requests'&&location.search.includes('prepareFixture=1'))return args.p_quote.startsWith('2222')?[
     {id:'x1',quote_id:args.p_quote,title:'Vidéo pour l’accueil',proposal_number:'D-2026-012-C1',status:'proposed',sent_at:null,extra_price:450,lines:[{label:'Vidéo de présentation',qty:1,price:450}]},
     {id:'x2',quote_id:args.p_quote,title:'Nouvelle page',proposal_number:'D-2026-012-C2',status:'approved',extra_price:100,lines:[{label:'Page',qty:1,price:100}]}]:[];
   // Backup: a fixed synthetic export; the status says none was made until one is.
   if(name==='owner_backup_status')return {last_backup_at:window.__backupAt||null,last_change_at:'2026-11-15T10:00:00Z'};
   if(name==='owner_backup_confirm'){window.__backupConfirmed=(window.__backupConfirmed||0)+1;window.__backupAt=new Date().toISOString();return window.__backupAt;}
   if(name==='owner_backup_export'){
     return {format:'dzoft-backup',version:1,exported_at:new Date().toISOString(),tables:{clients:[client],quotes:[quote],invoice_registry:[]},counts:{clients:1,quotes:1,invoice_registry:0,project_receipts:0}};}
   // Credit notes (« avoirs »): recorded in memory only.
   if(name==='issue_credit_note'){window.__credits=window.__credits||[];window.__creditArgs=args;
     const c={id:'cn-'+(window.__credits.length+1),number:'A-2026-000'+(window.__credits.length+1),quote_id:args.p_quote,invoice_id:args.p_invoice,invoice_number:'F-2026-0003',invoice_issued_on:'2026-11-15',invoice_amount:700,invoice_kind:'base',amount:args.p_amount==null?700:args.p_amount,effect:args.p_effect,full_cancel:args.p_amount==null,reason:args.p_reason,issued_on:'2026-11-18',issued_at:now};
     window.__credits.push(c);return c;}
   if(name==='is_owner')return true;
   if(name==='project_tracking'){
      // The server counts an extra only once invoiced: here the signed 200 € extra is not invoiced yet (remaining 700).
      if(summaryFixture)return {total:1500,base_total:1500,supplements:0,received:800,remaining:700,legacy:0,payment_statuses:[],updates:[],
        receipts:[{id:'rc-1',amount:450,method:'cash',received_on:'2026-11-04'},{id:'rc-2',amount:350,method:'transfer',received_on:'2026-11-14'}]};
      if(location.search.includes('invoiceFixture=1'))return {total:1500,base_total:1500,received:800,remaining:700,legacy:0,payment_statuses:[],
        receipts:[
          {id:'receipt-cash',invoice_id:'paid-cash',amount:450,method:'cash',received_on:'2026-11-04'},
          {id:'receipt-transfer',invoice_id:'paid-transfer',amount:350,method:'transfer',received_on:'2026-11-14'}
        ],updates:[],supplements:0,credit_notes:window.__credits||[],credits:(window.__credits||[]).filter(c=>c.effect==='reduce').reduce((n,c)=>n+c.amount,0)};
      return {total:1500,base_total:1500,received:450,remaining:1050,legacy:0,payment_statuses:[],receipts:[],updates:[],supplements:0};
    }
   if(location.search.includes('archiveFixture=1')&&name==='owner_list_change_requests')return [
     {id:'44444444-4444-4444-8444-444444444444',title:'Proposition en cours',status:'proposed',sent_at:now,proposal_number:'D-SYNTHETIC-001-C2',proposal_version:1,extra_price:120,created_at:now,lines:[{label:'Écran',qty:1,price:120}]},
     {id:'55555555-5555-4555-8555-555555555555',title:'Proposition retirée',status:'withdrawn',sent_at:now,proposal_number:'D-SYNTHETIC-001-C1',proposal_version:2,extra_price:350,created_at:now,lines:[{label:'Ajouts',qty:1,price:350}]}];
   // Unsent draft proposal (18 Nov 2026): « Modifier ce brouillon » re-prices it in place.
   if(location.search.includes('draftFixture=1')){
     window.__draft=window.__draft||{id:'33333333-3333-4333-8333-333333333333',title:'Ajouts demandés',status:'proposed',sent_at:null,proposal_number:'D-SYNTHETIC-001-C1',proposal_version:1,extra_price:400,already_done:true,timeline_impact:'',created_at:now,
       lines:location.search.includes('euroDiscount=1')?[{label:'Application complète',qty:1,price:30000},{label:'Remise commerciale',qty:1,price:-100}]
        :[{label:'Logo plus grand',qty:1,price:25,source:'j1'},{label:'Photo floutée avant le pass',qty:1,price:100,source:'j2'},{label:'Écran d’administration',qty:1,price:275},{label:'Vidéo de présentation',qty:1,price:0}]};
     if(name==='owner_list_change_requests')return [window.__draft];
     if(name==='owner_price_change_request'){window.__priceArgs=args;const t=args.p_lines.reduce((n,l)=>n+Math.round(l.qty*l.price*100),0)/100;
       window.__draft=Object.assign({},window.__draft,{lines:args.p_lines,extra_price:t,proposal_version:window.__draft.proposal_version+1,already_done:args.p_already_done});return window.__draft;}
   }
   if(name==='owner_list_change_requests')return summaryFixture?[
     {id:'11111111-1111-4111-8111-111111111111',title:'Synthetic signed extra',status:'approved',extra_price:200,decided_at:now,created_at:now,proposal_number:'D-SYNTHETIC-001-C1',lines:[{label:'Page',qty:1,price:200}]},
     {id:'22222222-2222-4222-8222-222222222222',title:'Synthetic pending proposal',status:'proposed',extra_price:500,created_at:now}]:[];
   if(name==='invoice_draft_amount')return {remaining:1050,has_final:false};
   if(name==='list_project_work_items')return work;
   if(name==='project_sync_overview')return {backend_enabled:true,last_success_at:now,last_checked:2,last_inserted:0};
   if(name==='sync_project_github_groups')return {added:0,checked:0,client_notified:false};
   if(name==='project_payment_admin_meta')return {};
   if(name==='brevo_delivery_monitor')return {webhook_configured:false,poll_enabled:true,received_events:1};
   return {};
  },
  fn:async(name,body)=>{window.__fnCalls=(window.__fnCalls||[]).concat([{name,body:JSON.parse(JSON.stringify(body||{}))}]);
    if(name==='payment-reminder'){if(body.action==='preview')return {lang:body.lang||'fr',invoice_id:'unpaid-final',client:'Synthetic Test Customer',email:'demo@example.invalid',phone:'33612345678',amount:'700,00 €',number:'F-2026-0003',message:'Bonjour, la facture est en pièce jointe (PDF).',has_pdf:true,pdf:{path:'u/x/i.pdf',name:'F-2026-0003.pdf'},invoices:[{id:'unpaid-final',label:'F-2026-0003'}],history:[]};
     return body.action==='email'?{ok:true}:{ok:true,url:'https://wa.me/33612345678?text=x'};}
    if(name==='send-invoice'){if(window.__sendFails)throw Error(window.__sendFails);window.__mailed=(window.__mailed||0)+1;return {ok:true,to:body.to,logged:true};}
    if(name==='owner-push'&&body&&body.action==='key')return {public_key:'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U'};
    if(name==='owner-push'&&body&&body.action==='test')return {ok:true,devices:1};
    // yourloyalty panel: invented shops, kept in the page so suspend and restore show; ?ylFixture=off = « not linked yet ».
    if(name==='yourloyalty-summary'){
     if(location.search.includes('ylFixture=off'))throw Object.assign(new Error('not_configured'),{status:503});
     const Y=window.__yl=window.__yl||{events:[{created_at:'2026-12-10T09:00:00Z',action:'shop_created',shop_name:'Salon Inventé',reason:null}],
      shops:[{id:'11111111-1111-4111-8111-111111111111',name:'Barbier <b>Fictif</b>',city:'Bondy',plan:'salon',created_at:'2026-12-01T09:00:00Z',trial_ends_at:null,subscription_status:'active',subscription_period_end:'2027-01-01T09:00:00Z',subscription_cancel_at_period_end:false,owner_email:'gerant@exemple.fr',clients:40,clients_offers:12,visits_30d:17,last_visit_at:'2026-11-20T09:00:00Z',offers_month:2,monthly_cents:2900},
       {id:'22222222-2222-4222-8222-222222222222',name:'Salon Inventé',city:null,plan:'trial',created_at:'2026-12-10T09:00:00Z',trial_ends_at:'2099-12-24T09:00:00Z',subscription_status:null,subscription_period_end:null,subscription_cancel_at_period_end:false,owner_email:null,clients:1,clients_offers:0,visits_30d:0,last_visit_at:null,offers_month:0},
       {id:'33333333-3333-4333-8333-333333333333',name:'Coiffure Exemple',city:'Paris',plan:'suspended',created_at:null,trial_ends_at:null,subscription_status:null,subscription_period_end:null,subscription_cancel_at_period_end:false,owner_email:null,clients:1,clients_offers:0,visits_30d:0,last_visit_at:null,offers_month:0}]};
     if(body&&(body.action==='suspend'||body.action==='restore')){
      const shop=Y.shops.find(x=>x.id===body.shop_id);if(!shop)throw new Error('shop_not_found');
      if(body.action==='suspend'){shop.before=shop.plan;shop.plan='suspended';Y.events.unshift({created_at:'2026-12-18T10:00:00Z',action:'shop_suspended',shop_name:shop.name,reason:body.reason});}
      else{shop.plan=shop.before||'trial';Y.events.unshift({created_at:'2026-12-18T10:00:00Z',action:'shop_restored',shop_name:shop.name,reason:null});}
      return {ok:true,result:'ok'};
     }
     // One shop's page: invented details and payments; ?ylPayments=off = Stripe could not be read.
     if(body&&body.action==='shop'){
      const shop=Y.shops.find(x=>x.id===body.shop_id);if(!shop)throw Object.assign(new Error('shop_not_found'),{status:404});
      return {shop:Object.assign({},shop,{slug:'commerce-invente',address_line:'1 rue Inventée, 93140 Bondy',postal_code:'93140',owner_name:'Gérant Inventé',business_type:'barber',siret:'73282932000074',opening_hours:'Mardi au samedi, 9 h – 19 h',stamp_target:10,reward_text:'Une coupe <b>offerte</b>',
       payments:location.search.includes('ylPayments=off')?null:shop.plan==='salon'?[{created_at:'2026-12-01T09:00:00Z',amount_cents:2900,refunded_cents:0,currency:'eur',state:'paid'},{created_at:'2026-11-01T09:00:00Z',amount_cents:2900,refunded_cents:0,currency:'eur',state:'failed'}]:[],
       events:Y.events.filter(e=>e.shop_name===shop.name)})};
     }
     if(body&&body.action==='extend_trial'){
      const shop=Y.shops.find(x=>x.id===body.shop_id);if(!shop)throw new Error('shop_not_found');
      if(shop.plan!=='trial')throw Object.assign(new Error('not_trial'),{status:400});
      shop.trial_ends_at=new Date(Date.parse(shop.trial_ends_at)+body.days*86400000).toISOString();
      Y.events.unshift({created_at:'2026-12-19T10:00:00Z',action:'trial_extended',shop_name:shop.name,reason:null,days:body.days});
      return {ok:true,result:'ok'};
     }
     const n=p=>Y.shops.filter(x=>p(x.plan)).length;
     return {generated_at:'2026-12-18T10:00:00Z',totals:{shops:3,subscribed:n(p=>p==='salon'),trial:n(p=>p==='trial'),suspended:n(p=>p==='suspended'),clients:42,visits_30d:17,
      monthly_cents:location.search.includes('ylRevenue=off')?null:2900*n(p=>p==='salon')},shops:Y.shops,events:Y.events};
    }
    return {};},
  files:{list:async()=>[],link:async()=>location.search.includes('invoiceFixture=1')?'data:application/pdf;base64,JVBERi0xLjQK':'',remove:()=>Promise.reject(Error('Read-only fixture')),
   // deliverableFixture: uploads are kept in memory (path, type, size) instead of being refused.
   upload:(path,file)=>location.search.includes('deliverableFixture=1')?((window.__uploads=window.__uploads||[]).push([path,file.type,file.size]),Promise.resolve('')):Promise.reject(Error('Read-only fixture'))},
  insert:(table,values)=>{window.__syntheticCalls.push('insert:'+table);
    if(table==='quotes'&&location.search.includes('prepareFixture=1')){const made=Object.assign({id:'44444444-4444-4444-8444-444444444444',status:'brouillon',shared:false,sent_at:null,accepted_at:null,created_at:new Date().toISOString(),steps:[]},JSON.parse(JSON.stringify(values)));(window.__inserted=window.__inserted||[]).push(values);window.__pq.unshift(made);return Promise.resolve(made);}
    if(table==='messages'&&location.search.includes('messagesFixture=1')){window.__msgs.push(Object.assign({id:'m'+(window.__msgs.length+1),created_at:new Date().toISOString(),read_at:null},values));return Promise.resolve({});}
    return Promise.reject(Error('Read-only fixture'));},
  update:(table,id,values)=>{window.__syntheticCalls.push('update:'+table);
   if(table==='quotes'&&values&&values.deleted_at){if(window.__pq)window.__pq.filter(x=>x.id===id).forEach(x=>{x.deleted_at=values.deleted_at;});sessionStorage.setItem('deletedQuote',id);return Promise.resolve({});}
    if(table==='clients'&&values&&'phone' in values){window.__phoneSaves=(window.__phoneSaves||[]).concat([values.phone]);client.phone=values.phone;}
    // saveFixture: behaves like the real server guard on paid invoices (refuses a save that sends invoices back).
    if(table==='quotes'&&location.search.includes('saveFixture=1')){(window.__savedKeys=window.__savedKeys||[]).push(Object.keys(values||{}).sort().join(','));
      return 'invoices' in (values||{})?Promise.reject(Error('An invoice with recorded receipts cannot be removed or changed')):Promise.resolve({});}
    if(table==='quotes'&&location.search.includes('prepareFixture=1')&&Object.keys(values).join()==='video_direction'){if(window.__saveFails)return Promise.reject(Error('Réseau indisponible'));const q=window.__pq.find(x=>x.id===id);if(q)Object.assign(q,values);(window.__dirSaves=window.__dirSaves||[]).push([id,values.video_direction]);return Promise.resolve(q);}
    if(table==='contract_withdrawals'){(window.__wdSaves=window.__wdSaves||[]).push([id,Object.keys(values).join()]);Object.assign(window.__wd[0],values);return Promise.resolve(window.__wd[0]);}
    if(table==='quotes'&&values&&'feature_progress' in values&&Object.keys(values).length===1){window.__fpSaves=(window.__fpSaves||[]).concat([JSON.parse(JSON.stringify(values.feature_progress))]);quote.feature_progress=values.feature_progress;return Promise.resolve({});}
    if(table==='quotes'&&values&&'github_repo' in values&&Object.keys(values).length===1){window.__repoSaves=(window.__repoSaves||[]).concat([values.github_repo]);quote.github_repo=values.github_repo;return Promise.resolve({});}
    if(table==='quotes'&&values&&'deliverables' in values&&Object.keys(values).length===1){window.__dvSaves=(window.__dvSaves||[]).concat([JSON.parse(JSON.stringify(values.deliverables))]);quote.deliverables=values.deliverables;return Promise.resolve({});}
    if(table==='quotes'&&values&&values.progress_draft){quote.progress_draft=values.progress_draft;return Promise.resolve({});}
    if(table==='settings'&&values&&'google_client_id' in values){window.__gcid=values.google_client_id;return Promise.resolve({});}
    if(table==='messages'&&location.search.includes('messagesFixture=1')){const m=(window.__msgs||[]).find(x=>x.id===id);if(m)Object.assign(m,values);return Promise.resolve({});}
    return Promise.reject(Error('Read-only fixture'));
  },
  remove:()=>Promise.reject(Error('Read-only fixture')),
  signOut:async()=>{}
 };
})();
`;

async function syntheticOwner(page) {
 // Routes are set on the whole browser context, not only the page: once admin/sw.js controls the pages,
 // requests of the next page (e.g. after a dashboard quick button) go through the service worker,
 // which page-level routes do not see. The real sb.js would then load and send the page to sign-in.
 const ctx=page.context();
 await ctx.route(url => url.pathname.endsWith('/admin/sb.js'), async route=>{
   await route.fulfill({status:200,contentType:'text/javascript; charset=utf-8',body:syntheticSb});
 });
 // Do not allow any private live API calls in these synthetic tests.
 await ctx.route('https://*.supabase.co/**', route=>route.abort('blockedbyclient'));
 await ctx.route('https://api.github.com/**', route=>route.fulfill({
  status:200,contentType:'application/json',body:'[]'
 }));
}

test('Owner dashboard renders real navigation and action panel with synthetic data', async ({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Since the 16 Nov redesign the owner lands on the global dashboard (#/tableau-de-bord);
 // the legacy "vue-classique" address forwards to the global overview.
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await page.waitForTimeout(250);
 if (!(await page.locator('#app').isVisible())) {
   const state=await page.evaluate(()=>({mockPresent:!!window.RDsb,fromUrl:typeof window.RDsb?.fromUrl,loginVisible:!!document.querySelector('#auth')&&!document.querySelector('#auth').hidden}));
   throw new Error('Synthetic admin failed to initialize: '+JSON.stringify({state,errors}));
 }
 await expect(page.locator('#app')).toBeVisible();
 await expect(page.locator('#auth')).toBeHidden();
 await expect(page.locator('#v-dash')).toBeVisible();
 await expect(page.locator('#sd-action-list')).toBeVisible();
 await expect(page.locator('#app .side [data-route="projets"]')).toBeAttached();
 await expect(page.locator('#app .side [data-route="tableau-de-bord"]')).toBeAttached();
 await expect(page.locator('#sd-stats')).toContainText('450');
 const todayText=await page.locator('#sd-stats').textContent();
 if(!/450/.test(todayText||'')){
  const diagnostic=await page.evaluate(()=>({mock:window.__syntheticVersion,calls:window.__syntheticCalls,toast:document.querySelector('#toast')?.textContent,panels:document.querySelector('#dash-focus')?.textContent?.slice(0,120)}));
  throw new Error('Synthetic dashboard did not render verified payments: '+JSON.stringify({diagnostic,errors}));
 }
 expect(errors,'JavaScript exceptions in authenticated synthetic admin').toEqual([]);
});

test('Client project weekly review and private task statuses render without a real account',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{
  waitUntil:'domcontentloaded'
 });
 await page.locator('[data-project-tab="work"]').click();
 await page.locator('details > summary').filter({hasText:'Journal privé du projet'}).first().click();
 await page.waitForTimeout(250);
 if (!(await page.locator('#c-journal').isVisible())) {
  const state=await page.evaluate(()=>({url:location.href,mock:window.__syntheticVersion,hasSession:!!window.RDsb?.session(),calls:window.__syntheticCalls,unhandled:window.__syntheticUnhandled,loading:document.querySelector('#loading')?.textContent}));
  throw new Error('Synthetic project failed to render: '+JSON.stringify({state,errors}));
 }
 await expect(page.locator('#c-journal')).toBeVisible();
 await expect(page.locator('#jr-weekly-slot')).toContainText("This week's project review");
 await expect(page.locator('#jr-tasks-slot')).toContainText(/Tâches et validations|Tasks and approvals/);
 await expect(page.locator('#jr-tasks-slot')).toContainText(/À vérifier|To verify/);
 await expect(page.locator('#jr-weekly-slot')).toContainText('Background sync');
 await expect(page.locator('#jr-github-slot')).toContainText(/Activité de développement|GitHub/);
 await expect(page.locator('#jr-quick-text')).toBeVisible();
 expect(errors,'JavaScript exceptions in the synthetic client project').toEqual([]);
});

test('Read-only synthetic owner tests never emit network requests containing real client information',async({page})=>{
 const external=[];
 await syntheticOwner(page);
 page.on('request',req=>{
  if(req.url().includes('supabase.co/rest/v1')||req.url().includes('supabase.co/functions/v1'))external.push(req.url());
 });
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211');
 await page.locator('[data-project-tab="work"]').click();
 await page.locator('details > summary').filter({hasText:'Journal privé du projet'}).first().click();
 await expect.poll(async()=> {
  const text=await page.locator('#jr-tasks-slot').textContent();return /Tâches et validations|Tasks and approvals/.test(text||'');
 }).toBeTruthy();
 expect(external,'Synthetic browser tests should not send API calls to production').toEqual([]);
});


test('Brevo status appears per recipient in the authenticated admin, without sending anything',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/#/vue-classique',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#email-log')).toContainText('Client: Delivered');
 await expect(page.locator('#email-log')).toContainText('You: Accepted by Brevo');
 await expect(page.locator('#email-delivery-health')).toContainText('Brevo delivery tracking active');
 await expect(page.locator('#email-log')).not.toContainText('You: Delivered');
});
test('Brevo status appears in private project activity with synthetic, read-only rows',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#activity-log')).toContainText('Delivered');
 await expect(page.locator('#activity-log')).toContainText('Accepted by Brevo');
});


test('Regular mobile browser keeps its dock and normal header; installed-only menu stays hidden',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Only the mobile layout is relevant');
 await syntheticOwner(page);
 await page.goto('admin/#/vue-classique',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#app')).toBeVisible();
 await expect(page.locator('body')).not.toHaveClass(/dzoft-installed-mobile/);
 await expect(page.locator('#app .side')).toBeVisible();
 await expect(page.locator('#app .top #b-out')).toBeHidden();
 await expect(page.locator('#app .workspace-more')).toBeVisible();
 await expect(page.locator('#dzoft-installed-app-menu')).toBeHidden();
});

test('Installed mobile admin has exactly one top menu, all routes, no bottom dock, and closes after navigation',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Only the mobile layout is relevant');
 // Simulate the Android installed PWA display-mode flag without contacting a real account.
 await page.addInitScript(()=>{
   const original=window.matchMedia.bind(window);
   window.matchMedia=function(query){
     if(query==='(display-mode: standalone)')return {
       media:query,matches:true,onchange:null,addEventListener(){},removeEventListener(){},
       addListener(){},removeListener(){},dispatchEvent(){return false;}
     };
     return original(query);
   };
 });
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#app')).toBeVisible();
 await expect(page.locator('body')).toHaveClass(/dzoft-installed-mobile/);
 await expect(page.locator('#app .side')).toBeHidden();
 await expect(page.locator('#app .top .brand')).toBeHidden();
 await expect(page.locator('#app .top #b-out')).toBeHidden();
 await expect(page.locator('#app .top .workspace-more')).toBeHidden();
 const menu=page.locator('#dzoft-installed-app-menu'),toggle=page.locator('#dzoft-installed-menu-toggle');
 await expect(toggle).toBeVisible();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 for(const route of ['tableau-de-bord','clients','devis','projets','comptabilite','messages','parametres'])
   await expect(menu.locator('button[data-app-route="'+route+'"]')).toBeVisible();
 await expect(menu.locator('a[href="../?workspace=admin"]')).toBeVisible();
 await expect(menu.locator('button[data-app-action="logout"]')).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await toggle.click();
 await menu.locator('button[data-app-route="parametres"]').click();
 await expect(page.locator('#v-settings')).toBeVisible();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await page.locator('#admin-language-settings button[data-dzoft-lang="en"]').click();
 await toggle.click();
 await expect(menu.locator('button[data-app-route="comptabilite"]')).toContainText('Accounts');
 await menu.locator('button[data-app-route="comptabilite"]').click();
 await expect(page.locator('#v-finance')).toBeVisible();
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 expect(errors,'Installed mobile menu should not introduce browser errors').toEqual([]);
 const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
 expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
});


test('Settings redesign keeps payment, security, backups and legal controls tucked away until opened',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('admin/#/vue-classique',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#app')).toBeVisible();
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#v-settings')).toBeVisible();
 await expect(page.locator('#admin-language-settings')).toBeVisible();
 const french=page.locator('#admin-language-settings [data-dzoft-lang="fr"]');
 const english=page.locator('#admin-language-settings [data-dzoft-lang="en"]');
 await expect(french).toHaveAttribute('aria-pressed','true');
 await english.click();
 await expect(english).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await expect(page.locator('#settings-payment')).not.toHaveAttribute('open');
 await expect(page.locator('#settings-security')).not.toHaveAttribute('open');
 await expect(page.locator('#settings-backup')).not.toHaveAttribute('open');
 await expect(page.locator('#settings-legal')).not.toHaveAttribute('open');
 await expect(page.locator('#p-holder')).toBeHidden();
 await page.locator('#settings-payment>summary').click();
 await expect(page.locator('#p-holder')).toBeVisible();
 await expect(page.locator('#p-save')).toBeVisible();
 await page.locator('#settings-security>summary').click();
 await expect(page.locator('#mfa-box')).toBeVisible();
 await expect(page.locator('#settings-payment')).not.toHaveAttribute('open');
 await page.locator('#settings-backup>summary').click();
 await expect(page.locator('#backup-readiness')).toBeVisible();
 await page.locator('#settings-legal>summary').click();
 await expect(page.locator('#settings-legal a[href="../cgv-2026-10.html"]')).toBeVisible();
 expect(errors,'Settings redesign must not cause browser errors').toEqual([]);
 const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
 expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
});

test('Installed mobile one-menu navigates to clean accordion Settings',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Installed PWA check needs mobile viewport');
 await page.addInitScript(()=>{
  const original=window.matchMedia.bind(window);
  window.matchMedia=function(query){
   if(query==='(display-mode: standalone)')return {
    media:query,matches:true,onchange:null,addEventListener(){},removeEventListener(){},
    addListener(){},removeListener(){},dispatchEvent(){return false;}
   };
   return original(query);
  };
 });
 await syntheticOwner(page);
 await page.goto('admin/#/vue-classique',{waitUntil:'domcontentloaded'});
 await expect(page.locator('body')).toHaveClass(/dzoft-installed-mobile/);
 await page.locator('#dzoft-installed-menu-toggle').click();
 await page.locator('#dzoft-installed-menu-panel button[data-app-route="parametres"]').click();
 await expect(page.locator('#v-settings')).toBeVisible();
 await expect(page.locator('#admin-language-settings')).toBeVisible();
 await expect(page.locator('#app .side')).toBeHidden();
 await expect(page.locator('#dzoft-installed-menu-toggle')).toBeVisible();
 await expect(page.locator('#settings-payment')).not.toHaveAttribute('open');
 await page.locator('#settings-payment>summary').click();
 await expect(page.locator('#p-iban')).toBeVisible();
});


test('Invoice creator shows editable server-approved amount and prevents an excessive invoice',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 const amount=page.locator('#iv-amount');
 await expect(amount).toBeEnabled();
 await expect(amount).toHaveValue('1050.00');
 const issue=page.locator('[data-iv="final"]');
 await expect(issue).toBeEnabled();
 await amount.fill('350,50');
 await expect(page.locator('[data-iv-hint]')).toContainText('Facture intermédiaire');
 await expect(page.locator('[data-iv-hint]')).toContainText('699');
 await expect(issue).toBeEnabled();
 await amount.fill('1250');
 await expect(issue).toBeDisabled();
 await amount.fill('350.50');
 // Step 1 is a cancellable preview. No official number exists yet.
 await issue.click();
 const preview=page.locator('[data-invoice-review]');
 await expect(preview).toBeVisible();
 await expect(preview).toContainText('350,50');
 await preview.locator('[data-iv="cancel"]').click();
 await expect(preview).toBeHidden();
 await issue.click();
 await expect(preview).toBeVisible();
 // Step 2 is protected by an explicit final confirmation; dismiss it.
 page.once('dialog',async dialog=>dialog.dismiss());
 await preview.locator('[data-iv="confirm"]').click();
 await expect.poll(()=>page.evaluate(()=>window.__syntheticCalls.filter(x=>x.includes('issue_')).length)).toBe(0);
 expect(await page.evaluate(()=>window.__syntheticUnhandled)).toEqual([]);
});


test('One search finds clients, quotes and projects and opens the record',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#app')).toBeVisible();
 await page.locator('#app .side [data-route="clients"]').click();
 await expect(page.locator('#v-dossiers')).toBeVisible();
 const field=page.locator('#dossier-search');
 await expect(field).toBeVisible();
 await field.fill('Synthetic');
 await expect(page.locator('#dzoft-case-finder')).toBeVisible();
 await expect(page.locator('#dzoft-case-finder-count')).toContainText(/résultat|result/);
 await expect(page.locator('.dzoft-case-result').first()).toBeVisible();
 // Phase 1 (29 Dec 2026): a result opens the record itself — a project
 // result goes to its suivi page instead of scrolling to a list row.
 await page.locator('.dzoft-case-result').filter({hasText:/Projet|Project/}).first().click();
 await expect(page).toHaveURL(/admin\/suivi\.html\?q=/);
 await page.goBack();
 await expect(field).toBeVisible();
 await field.fill('xyz-no-customer-exists');
 await expect(page.locator('.dzoft-case-empty')).toContainText(/Aucun résultat|No matching/);
 await field.press('Escape');
 await expect(page.locator('#dzoft-case-finder')).toBeHidden();
 expect(errors).toEqual([]);
});

test('Project quick actions open the payment, publish and message forms without new backend calls',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 // 14 Dec 2026: one main action at the top; each other action sits in the tab it acts on (same four buttons, once each).
 await expect(page.locator('.workspace-intro [data-workspace-action]')).toHaveText(['Créer un message ↗']);
 await expect(page.locator('[data-workspace-action]')).toHaveCount(4);
 await expect(page.locator('#project-panel-work [data-workspace-action]')).toHaveText(['＋ Mise à jour']);
 await expect(page.locator('#project-panel-billing [data-workspace-action]')).toHaveText(['€ Enregistrer un paiement','＋ Ajouter un supplément']);
 // Even with the payment details folded, the action unfolds them and opens the form.
 await page.evaluate(()=>{const d=document.getElementById('iv-payments-advanced');if(d)d.open=false;});
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('[data-workspace-action="payment"]').click();
 await expect(page.locator('#tracking-admin details.tracking-editor:not(.tracking-report-editor)')).toHaveAttribute('open','');
 await expect(page.locator('#tracking-admin details.tracking-editor:not(.tracking-report-editor)')).toBeVisible();
 await page.locator('[data-project-tab="work"]').click();
 await page.locator('[data-workspace-action="progress"]').click();
 await expect(page.locator('#tracking-publish details.tracking-editor')).toHaveAttribute('open','');
 await page.locator('[data-workspace-action="message"]').click();
 await expect(page.locator('#c-msg')).toBeVisible();
 const calls=await page.evaluate(()=>window.__syntheticCalls);
 expect(calls.filter(c=>/issue_|record_project_payment|publish_project_updates/.test(c))).toEqual([]);
 expect(errors).toEqual([]);
});


test('Focused project navigation keeps overview, work, money, documents and messages accessible',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 const tabs=page.locator('.project-focus-tab');
 await expect(tabs).toHaveCount(5);
 await expect(page.locator('#project-panel-overview')).toBeVisible();
 await expect(page.locator('#project-panel-work')).toBeHidden();
 await expect(page.locator('#project-panel-billing')).toBeHidden();
 await expect(page.locator('[data-project-tab="overview"]')).toHaveAttribute('aria-selected','true');
 // 17 Nov 2026: one project page; the overview shows the client card and the money tiles.
 await expect(page.locator('.project-overview-card')).toHaveCount(0);
 await expect(page.locator('#ps-summary .ps-next')).toHaveCount(1);
 await expect(page.locator('#ps-summary .ps-card')).toHaveCount(3);
 await page.locator('[data-project-tab="work"]').click();
 await expect(page.locator('#project-panel-work')).toBeVisible();
 await expect(page.locator('#c-steps')).toBeVisible();
 await page.locator('[data-project-tab="billing"]').click();
 await expect(page.locator('#c-inv')).toBeVisible();
 await expect(page.locator('#iv-amount')).toBeEnabled();
 await expect(page.locator('#c-changes')).toBeHidden(); // behind its chip (15 Dec 2026)
 await page.locator('[data-money-part="extras"]').click();
 await expect(page.locator('#c-changes')).toBeVisible();await expect(page.locator('#c-inv')).toBeHidden();
 await page.locator('[data-project-tab="documents"]').click();
 await expect(page.locator('#ps-docs')).toContainText('Devis signé');
 await expect(page.locator('#c-docs')).toBeVisible();
 await page.locator('[data-project-tab="messages"]').click();
 await expect(page.locator('#c-msg')).toBeVisible();
 await page.locator('#project-panel-messages .workspace-fold > summary').filter({hasText:/Historique des e-mails|Email and project activity/}).click();
 await expect(page.locator('#c-activity')).toBeVisible();
 await page.locator('[data-project-tab="overview"]').click();
 await expect(page.locator('#ps-summary .ps-row').last()).toContainText('€');
 await expect(page.locator('#project-panel-messages')).toBeHidden();
 const calls=await page.evaluate(()=>window.__syntheticCalls);
 expect(calls.filter(c=>/issue_|record_project_payment|publish_project_updates/.test(c))).toEqual([]);
 expect(errors).toEqual([]);
});

test('Owner home offers a single workspace search and safe quick actions',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#sd-find')).toBeVisible();
 await page.locator('#sd-find').click();
 await expect(page.locator('#v-dossiers')).toBeVisible();
 const search=page.locator('#dossier-search');
 await expect(search).toBeVisible();
 await search.fill('Synthetic');
 await expect(page.locator('.dzoft-case-result').first()).toBeVisible();
 // A money tile leads to billing; the trash lives in Paramètres.
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await page.locator('#sd-stats [data-go="finance"]').first().click();
 await expect(page.locator('#v-finance')).toBeVisible();
 await expect(page.locator('#app .side [data-route="corbeille"]')).toHaveCount(0);
 await expect(page.locator('#app .side [data-route="assistant"]')).toHaveCount(1);
 expect(errors).toEqual([]);
});

test('Financial dashboard shows actual receipts and outstanding money separately',async({page},testInfo)=>{
 await syntheticOwner(page);
 await page.goto('admin/#/vue-classique',{waitUntil:'domcontentloaded'});
 const panel=page.locator('#today-action-center');
 await expect(panel).toContainText(/Reçu et confirmé|Received and verified/);
 await expect(panel).toContainText(/Reste à encaisser|Still outstanding/);
 await expect(panel).toContainText('450');
 if(testInfo.project.name.includes('desktop')){
   await expect(page.locator('#app .top #b-out')).toBeVisible();
   await expect(page.locator('#app .workspace-more')).toBeHidden();
 }else{
   await expect(page.locator('#app .top #b-out')).toBeHidden();
   await page.locator('#app .workspace-more>summary').click();
   await expect(page.locator('#app .workspace-more [data-extra="logout"]')).toBeVisible();
 }
});

test('Keeping progress private cannot publish or email the client',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="work"]').click();
 await expect(page.locator('.tracking-private-intro')).toBeVisible();
 const editor=page.locator('#tracking-publish details.tracking-editor');
 await editor.locator('summary').click();
 const form=editor.locator('form');
 await form.locator('textarea[name=summary]').first().fill('Synthetic work requiring verification');
 await expect(form.locator('[name=audience][value=private]')).toBeChecked();
 await form.locator('[data-sharing-submit]').click();
 await expect(page.locator('#tracking-publish [role=status]').last()).toContainText(/Brouillon enregistré|Private draft saved/);
 await expect.poll(()=>page.evaluate(()=>window.__syntheticCalls.filter(s=>s.includes('publish_project_updates')||s.includes('owner_publish_github_progress_draft')).length)).toBe(0);
 await form.locator('[name=audience][value=client]').check();
 await form.locator('[data-sharing-submit]').click();
 await expect(page.locator('#tracking-publish [role=status]').last()).toContainText(/Cochez|Check the confirmation/);
 await form.locator('[name=verified]').check();
 page.once('dialog',dialog=>dialog.dismiss());
 await form.locator('[data-sharing-submit]').click();
 await expect.poll(()=>page.evaluate(()=>window.__syntheticCalls.filter(s=>s.includes('publish_project_updates')||s.includes('owner_publish_github_progress_draft')).length)).toBe(0);
});


test.describe('Populated invoice layout and bilingual receipts',()=>{
 test.use({serviceWorkers:'block'});
 test('Issued invoice cards stay full width and show independently confirmed receipts in both languages',async({page})=>{
 await syntheticOwner(page);
 // Block PWA SW registration in this synthetic test: a controlling service worker
 // bypasses Playwright route mocks on reload and replaces the fake owner session.
 await page.route('**/admin/sw.js',route=>route.abort('blockedbyclient'));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url='admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1';
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 const records=page.locator('.invoice-record');
 await expect(records).toHaveCount(3);
 const ledger=page.locator('#iv-payment-truth');
 await expect(ledger).toContainText('800');
 await expect(ledger).toContainText('700');
 await expect(ledger).toContainText('450');
 await expect(ledger).toContainText('350');
 await expect(ledger).toContainText('Espèces');
 await expect(ledger).toContainText('Virement');
 await expect(records.nth(0).locator('.invoice-record-status')).toContainText('Paiement reçu et confirmé');
 await expect(records.nth(1).locator('.invoice-record-status')).toContainText('Paiement reçu et confirmé');
 await expect(records.nth(2).locator('.invoice-record-status')).toContainText('Aucun paiement reçu');
 await records.nth(2).locator('details.invoice-record-more > summary').click();
 await expect(records.nth(2).locator('.invoice-fixed-values')).toBeVisible();
 const geometry=await page.evaluate(()=>[...document.querySelectorAll('#invs .invoice-record')].map(card=>{
   const c=card.getBoundingClientRect(),h=card.querySelector('.invoice-record-head').getBoundingClientRect();
   const a=card.querySelector('.invoice-record-actions').getBoundingClientRect(),m=card.querySelector('.invoice-record-more').getBoundingClientRect();
   return {cw:c.width,hw:h.width,actionsTop:a.top,headerBottom:h.bottom,mw:m.width,ml:m.left,cl:c.left,mr:m.right,cr:c.right};
 }));
 for(const r of geometry){
  expect(r.hw).toBeGreaterThan(r.cw*.83);
  expect(r.actionsTop).toBeGreaterThanOrEqual(r.headerBottom-2);
  expect(r.mw).toBeGreaterThan(r.cw*.8);
  expect(r.ml).toBeGreaterThanOrEqual(r.cl);
  expect(r.mr).toBeLessThanOrEqual(r.cr+2);
 }
 await page.evaluate(()=>localStorage.setItem('dzoft-ui-locale','en'));
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 await expect(page.locator('.invoice-record')).toHaveCount(3);
 await expect(page.locator('#iv-payment-truth')).toContainText('Bank transfer');
 await expect(page.locator('#iv-payment-truth')).toContainText('Cash');
 await expect(page.locator('.invoice-record').nth(2).locator('details.invoice-record-more > summary')).toContainText('Invoice details');
 await expect(page.locator('.invoice-record').nth(2).locator('.invoice-record-status')).toContainText('No payment confirmed');
 expect(errors).toEqual([]);
});
});


test('Desktop shows sidebar navigation once and keeps direct logout; mobile retains account menu',async({page},testInfo)=>{
 await syntheticOwner(page);
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#app')).toBeVisible();
 const side=page.locator('#app .side');
 const headerMenu=page.locator('#app .top .workspace-more');
 const logout=page.locator('#app .top #b-out');
 if(testInfo.project.name.includes('desktop')){
   await expect(side).toBeVisible();
   await expect(side.locator('[data-route="parametres"]')).toBeVisible();
   await expect(side.locator('[data-route="assistant"]')).toBeVisible();
   await expect(side.locator('.dzoft-v6-link[data-route]')).toHaveCount(10);
   await expect(headerMenu).toBeHidden();
   await expect(logout).toBeVisible();
   await expect(page.locator('#dzoft-installed-app-menu')).toBeHidden();
 }else{
   await expect(headerMenu).toBeVisible();
   await expect(logout).toBeHidden();
 }
});


test('Unpaid official invoice routes to verified receipt editor without recording money',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 const invoices=page.locator('#invs .invr');
 await expect(invoices).toHaveCount(3);
 await expect(invoices.locator('input.paid')).toHaveCount(0);
 const final=invoices.filter({hasText:'F-2026-0003'});
 await final.locator('details.invoice-record-more>summary').click();
 const start=final.locator('[data-a="record-payment"]');
 await expect(start).toBeVisible();
 const initial=await page.evaluate(()=>window.__syntheticCalls.filter(v=>v.startsWith('rpc:record_project_payment')).length);
 await start.click();
 await expect(page.locator('#iv-payments-advanced')).toHaveAttribute('open','');
 const receiptForm=page.locator('#tracking-admin details.tracking-editor:not(.tracking-report-editor)>form');
 await expect(receiptForm).toBeVisible();
 await expect(receiptForm.locator('select[name="invoice"]')).toHaveValue('unpaid-final');
 await expect(receiptForm.locator('input[name="amount"]')).toHaveValue('700');
 const after=await page.evaluate(()=>window.__syntheticCalls.filter(v=>v.startsWith('rpc:record_project_payment')).length);
 expect(after).toBe(initial);
 expect(errors).toEqual([]);
});


test('After a recorded payment e-mail, « Prévenir aussi par WhatsApp » is written and only opens WhatsApp',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1&phoneFixture=1',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{window.__opened=[];window.open=(u)=>{window.__opened.push(String(u));return {opener:null,closed:false,close(){}};};});
 await page.locator('[data-project-tab="billing"]').click();
 const final=page.locator('#invs .invr').filter({hasText:'F-2026-0003'});
 await final.locator('details.invoice-record-more>summary').click();
 await final.locator('[data-a="record-payment"]').click();
 const form=page.locator('#tracking-admin details.tracking-editor:not(.tracking-report-editor)>form');
 await expect(form).toBeVisible();
 const notify=form.locator('input[name="notify"]');
 await form.locator('select[name="method"]').selectOption({index:1});
 if(!(await notify.isChecked()))await notify.check();
 await form.locator('button[type=submit]').click();
 await expect.poll(()=>page.evaluate(()=>window.__syntheticCalls.filter(v=>v==='rpc:record_project_payment').length)).toBe(1);
 const bar=page.locator('#client-wa-bar');
 await expect(bar).toBeVisible();
 await expect(bar.locator('[data-wa-phone]')).toHaveValue('+33 6 98 76 54 32');
 await expect(bar.locator('[data-wa-text]')).toHaveValue(/j’ai bien reçu votre paiement de 700,00\s€ pour le projet D-SYNTHETIC-001/);
 await expect(bar.locator('[data-wa-text]')).toHaveValue(/espace\/(\?projet=|#)/);
 // Opening WhatsApp sends nothing and saves nothing: the client record already has its phone.
 const before=await page.evaluate(()=>window.__syntheticCalls.length);
 await bar.locator('[data-wa-go]').click();
 await expect.poll(()=>page.evaluate(()=>window.__opened.filter(u=>u.startsWith('https://wa.me/')).length)).toBe(1);
 expect(await page.evaluate(()=>window.__opened.find(u=>u.startsWith('https://wa.me/')))).toMatch(/^https:\/\/wa\.me\/33698765432\?text=/);
 expect(await page.evaluate(n=>window.__syntheticCalls.slice(n),before)).toEqual([]);
 await bar.locator('[data-wa-later]').click();
 await expect(bar).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('Settings language reacts to updated text and accessible labels, but never client-authored content',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',err=>errors.push(err.message));
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#v-settings')).toBeVisible();
 await page.locator('#admin-language-settings [data-dzoft-lang="en"]').click();
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 await page.evaluate(()=>{
   const root=document.createElement('section');root.id='test-reactive-locale';
   root.innerHTML='<p id="test-reactive-status">Paiement reçu</p><input id="test-reactive-input" placeholder="Montant (€)" aria-label="Numéro officiel externe"><p data-no-translate id="test-authored-text">Annuler</p>';
   document.body.appendChild(root);
 });
 await expect(page.locator('#test-reactive-status')).toHaveText('Payment received');
 await expect(page.locator('#test-reactive-input')).toHaveAttribute('placeholder','Amount (€)');
 await expect(page.locator('#test-reactive-input')).toHaveAttribute('aria-label','Existing external invoice number');
 await expect(page.locator('#test-authored-text')).toHaveText('Annuler');
 // Reactivity: update the same Text node, and then change two existing attributes.
 await page.evaluate(()=>{
   document.querySelector('#test-reactive-status').firstChild.nodeValue='Annuler';
   const input=document.querySelector('#test-reactive-input');
   input.setAttribute('placeholder','Numéro officiel externe');
   input.setAttribute('aria-label','Montant (€)');
 });
 await expect(page.locator('#test-reactive-status')).toHaveText('Cancel');
 await expect(page.locator('#test-reactive-input')).toHaveAttribute('placeholder','Existing external invoice number');
 await expect(page.locator('#test-reactive-input')).toHaveAttribute('aria-label','Amount (€)');
 await page.locator('#admin-language-settings [data-dzoft-lang="fr"]').click();
 await expect(page.locator('#test-reactive-status')).toHaveText('Annuler');
 await expect(page.locator('#test-reactive-input')).toHaveAttribute('placeholder','Numéro officiel externe');
 await expect(page.locator('#test-reactive-input')).toHaveAttribute('aria-label','Montant (€)');
 await expect(page.locator('#test-authored-text')).toHaveText('Annuler');
 expect(errors).toEqual([]);
});


test('Standalone quote editor surfaces failed saves and supports Retry without real data writes',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto('admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#sheet')).toBeVisible();
 const name=page.locator('#c-name');
 await expect(name).toBeVisible();
 await name.fill('Synthetic quote save retry');
 await expect(page.locator('#sync')).toContainText('échec',{timeout:10000});
 const retry=page.locator('#b-retry');
 await expect(retry).toBeVisible();
 const before=await page.evaluate(()=>window.__syntheticCalls.filter(c=>c==='update:quotes').length);
 await retry.click();
 await expect.poll(()=>page.evaluate(()=>window.__syntheticCalls.filter(c=>c==='update:quotes').length)).toBeGreaterThan(before);
 await expect(retry).toBeVisible();
 await page.locator('#b-import').click();
 await page.locator('#importtext').fill('Draft pasted from a message');
 await page.locator('#b-cancel').click();
 await expect(page.locator('#importtext')).toHaveValue('');
 await expect(page.locator('#importbox')).not.toHaveClass(/open/);
 expect(errors).toEqual([]);
});

test.describe('Dashboard to project page',()=>{
 test.use({serviceWorkers:'block'}); // the admin service worker must not serve the real sb.js on the next page
test('Dashboard is the global finance page; a project opens on its own page from it',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page).toHaveURL(/\/admin\/#\/tableau-de-bord$/);
 await expect(page.locator('#v-dash')).toBeVisible();
 await expect(page.locator('#sd-title')).toContainText(/Aujourd’hui|Today/);
 await expect(page.locator('#sd-stats')).toContainText('1 500');
 await expect(page.locator('#app .side [data-route="tableau-de-bord"]')).toHaveAttribute('aria-current','page');
 const projectLink=page.locator('#sd-project-list a.sd-project').first();
 await expect(projectLink).toHaveAttribute('href','suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211');
 await projectLink.click();
 await expect(page).toHaveURL(/\/admin\/suivi\.html\?q=0f1e2d3c-4b5a-4697-8877-665544332211/);
 await expect(page.locator('#ps-summary .ps-row').first()).toContainText('1 500');
 expect(errors).toEqual([]);
});
});

test.describe('Cross-page synthetic finance navigation',()=>{
 test.use({serviceWorkers:'block'}); // Prevent registered PWA SW intercepting mocked sb.js on the next page.
 test('Old project addresses open the matching tab of the one project page; the menu marks Projets',async({page})=>{
 await syntheticOwner(page);
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 for(const [old,tab,target] of [['#documents','Documents','#ps-docs'],['#journal','Travaux et demandes','#c-journal'],['#invoices','Paiements','#c-inv'],['#activity','Messages','#c-msg']]){
  await page.goto('admin/projet.html?q='+q+old,{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(/\/admin\/suivi\.html\?q=/);
  await expect(page.locator('.project-focus-tab[aria-selected="true"]')).toHaveText(tab);
  await expect(page.locator(target)).toBeVisible();
  await expect(page.locator('#dzoft-editor-sidebar a[aria-current="page"]')).toHaveAttribute('href','./#/projets');
 }
 });
});

test('Dashboard quick buttons open the right form inside the project, after choosing it',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // One accepted project: the button goes straight to it.
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#sd-quick [data-quick]')).toHaveCount(2);
 await page.locator('#sd-quick [data-quick="pay"]').click();
 await expect(page).toHaveURL(/suivi\.html\?q=0f1e2d3c-4b5a-4697-8877-665544332211#billing$/);
 await expect(page.locator('#tracking-admin details.tracking-editor:not(.tracking-report-editor)')).toHaveAttribute('open','');
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211#work/publish',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#tracking-publish details.tracking-editor')).toHaveAttribute('open','');
 await expect(page).toHaveURL(/#work$/);
 // Several projects: a dialog asks which one; Cancel goes nowhere.
 await page.goto('admin/?twoProjects=1#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await page.locator('#sd-new-quote').click();await page.locator('#sd-new-extra-choice').click();
 await expect(page.locator('#sd-pick')).toBeVisible();
 await expect(page.locator('#sd-pick-select option')).toHaveCount(2);
 await page.locator('#sd-pick-cancel').click();
 await expect(page.locator('#sd-pick')).toBeHidden();
 await expect(page).toHaveURL(/#\/tableau-de-bord$/);
 await page.locator('#sd-new-quote').click();await page.locator('#sd-new-extra-choice').click();
 await page.locator('#sd-pick-select').selectOption('0f1e2d3c-4b5a-4697-8877-665544332211');
 await page.locator('#sd-pick-go').click();
 await expect(page).toHaveURL(/suivi\.html\?q=0f1e2d3c-4b5a-4697-8877-665544332211#billing/);
 await expect(page.locator('#dzoft-owner-changes .dzoft-change-new[data-new-proposal]')).toHaveAttribute('open','');
 expect(errors).toEqual([]);
});

test('« + Nouveau devis ou supplément » asks first: new project, or extra on a project in progress',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/?twoProjects=1#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#sd-new-quote')).toHaveText('+ Nouveau devis ou supplément');
 // Cancel: nothing happens.
 await page.locator('#sd-new-quote').click();
 await expect(page.locator('#sd-new')).toBeVisible();
 await expect(page.locator('#sd-new .sd-new-choice')).toHaveCount(2);
 if(testInfo.project.name.includes('mobile')){
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
 }
 await page.locator('#sd-new-cancel').click();
 await expect(page.locator('#sd-new')).toBeHidden();
 await expect(page).toHaveURL(/#\/tableau-de-bord$/);
 // New project: the usual new-quote screen.
 await page.locator('#sd-new-quote').click();
 await page.locator('#sd-new-quote-choice').click();
 await expect(page).toHaveURL(/#\/devis/);
 // The three create entries open (brief / template / manual); cancelling creates nothing.
 await expect(page.locator('#q-new-choice')).toBeVisible();
 await page.locator('#q-new-choice button[value="cancel"]').click();
 await expect(page.locator('#q-new-choice')).toBeHidden();
 // Extra: choose the project, then its calculator opens (nothing created yet).
 await page.goto('admin/?twoProjects=1#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>(window.__syntheticCalls||[]).filter(c=>/create_priced|price_change|change_proposal/.test(c)).length);
 await page.locator('#sd-new-quote').click();
 await page.locator('#sd-new-extra-choice').click();
 await expect(page.locator('#sd-pick')).toBeVisible();
 expect(await page.evaluate(()=>(window.__syntheticCalls||[]).filter(c=>/create_priced|price_change|change_proposal/.test(c)).length)).toBe(before);
 await page.locator('#sd-pick-select').selectOption('0f1e2d3c-4b5a-4697-8877-665544332211');
 await page.locator('#sd-pick-go').click();
 await expect(page).toHaveURL(/suivi\.html\?q=0f1e2d3c-4b5a-4697-8877-665544332211#billing/);
 await expect(page.locator('#dzoft-owner-changes .dzoft-change-new[data-new-proposal]')).toHaveAttribute('open','');
 expect(errors).toEqual([]);
});

test('Quick backup: encrypted download, readable with its password only, and a dashboard reminder until it is done',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Reminder while no backup exists, and it opens the backup section.
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const reminder=page.locator('#sd-action-list [data-go="backup"]');
 await expect(reminder).toHaveCount(1);
 await reminder.click();
 await expect(page).toHaveURL(/#\/parametres$/);
 await expect(page.locator('#settings-backup')).toHaveAttribute('open','');
 await expect(page.locator('#backup-status')).toContainText('Aucune sauvegarde');
 // Passwords are checked before anything is asked from the server.
 const before=await page.evaluate(()=>window.__syntheticCalls.filter(c=>c==='rpc:owner_backup_export').length);
 await page.fill('#backup-pass','court');await page.fill('#backup-pass2','court');await page.click('#backup-save');
 await expect(page.locator('#backup-msg')).toContainText('au moins 10');
 await page.fill('#backup-pass','un-mot-de-passe-long');await page.fill('#backup-pass2','un-autre-mot-de-passe');await page.click('#backup-save');
 await expect(page.locator('#backup-msg')).toContainText('pas identiques');
 expect(await page.evaluate(()=>window.__syntheticCalls.filter(c=>c==='rpc:owner_backup_export').length)).toBe(before);
 // Save: one encrypted file, nothing readable in it.
 await page.fill('#backup-pass','un-mot-de-passe-long');await page.fill('#backup-pass2','un-mot-de-passe-long');
 const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#backup-save')]);
 expect(dl.suggestedFilename()).toMatch(/^dzoft-sauvegarde-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.dzoftbak$/);
 const file=testInfo.outputPath('backup.dzoftbak');await dl.saveAs(file);
 const raw=(await import('node:fs')).readFileSync(file,'utf8');const json=JSON.parse(raw);
 expect(json.format).toBe('dzoft-backup-encrypted');expect(json.cipher).toBe('AES-256-GCM');expect(json.kdf.iterations).toBe(310000);
 expect(raw).not.toContain('Synthetic Test Customer');
 await expect(page.locator('#backup-msg')).toContainText('Sauvegarde téléchargée');
 // The backup is recorded once, after the file was created, never by the export alone.
 await expect.poll(()=>page.evaluate(()=>window.__backupConfirmed||0)).toBe(1);
 await expect(page.locator('#backup-pass')).toHaveValue('');
 await expect(page.locator('#backup-status')).toContainText('Dernière sauvegarde');
 // The section badge and the dashboard reminder follow at once, without reloading the page (17 Dec 2026).
 await expect(page.locator('#settings-backup .settings-fold-status')).toHaveText('À jour');
 await page.evaluate(()=>{location.hash='#/tableau-de-bord';});
 await expect(page.locator('#sd-action-list [data-go="backup"]')).toHaveCount(0);
 await page.evaluate(()=>{location.hash='#/parametres';});
 await expect(page.locator('#settings-backup')).toBeVisible();
 // Check: right password shows the contents; wrong password does not.
 await page.locator('#backup-verify-box summary').click();
 await page.setInputFiles('#backup-file',file);
 await page.fill('#backup-check-pass','mauvais-mot-de-passe');await page.click('#backup-verify');
 await expect(page.locator('#backup-check-result')).toContainText('Mot de passe incorrect');
 await page.fill('#backup-check-pass','un-mot-de-passe-long');await page.click('#backup-verify');
 await expect(page.locator('#backup-check-result')).toContainText('Sauvegarde lisible');
 await expect(page.locator('#backup-check-result')).toContainText('Clients');
 if(testInfo.project.name.includes('mobile')){
  const w=await page.evaluate(()=>({s:document.documentElement.scrollWidth,v:document.documentElement.clientWidth}));
  expect(w.s).toBeLessThanOrEqual(w.v+4);
 }
 expect(errors).toEqual([]);
});

test('Google Drive backup: one-time link, then one click sends the encrypted file to the DZOFT folder',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Google is simulated: no real sign-in, no real Drive.
 await page.addInitScript(()=>{
  window.__tokenRequests=0;
  window.google={accounts:{oauth2:{initTokenClient:(cfg)=>({requestAccessToken:()=>{window.__tokenRequests++;window.__scope=cfg.scope;window.__clientUsed=cfg.client_id;
    setTimeout(()=>window.__denyNext?(window.__denyNext=false,cfg.callback({error:'access_denied'})):cfg.callback({access_token:'synthetic-token'}),10);}})}}};
 });
 const uploads=[];let folderCreated=0;
 await page.context().route('https://accounts.google.com/**',r=>r.fulfill({status:200,contentType:'application/javascript',body:''}));
 await page.context().route('https://www.googleapis.com/**',async r=>{
  const req=r.request(),url=req.url();
  expect(req.headers()['authorization']).toBe('Bearer synthetic-token');
  if(url.includes('/upload/drive/v3/files')){uploads.push(req.postData()||'');return r.fulfill({json:{id:'file-1',name:'dzoft-sauvegarde.dzoftbak',webViewLink:'https://drive.google.com/file/d/file-1/view'}});}
  if(req.method()==='GET')return r.fulfill({json:{files:folderCreated?[{id:'folder-1'}]:[]}});
  folderCreated++;return r.fulfill({json:{id:'folder-1'}});
 });
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await page.locator('#settings-backup summary').first().click();
 // Not linked yet: no Drive button, the one-time setting is open.
 await expect(page.locator('#backup-drive')).toBeHidden();
 await expect(page.locator('#backup-drive-setup')).toHaveAttribute('open','');
 await page.fill('#backup-drive-client','not-a-client-id');await page.click('#backup-drive-save');
 await expect(page.locator('#backup-drive-msg')).toContainText('ne ressemble pas');
 await page.fill('#backup-drive-client','123456789012-abcdef123.apps.googleusercontent.com');await page.click('#backup-drive-save');
 await expect(page.locator('#backup-drive-msg')).toContainText('relié');
 await expect(page.locator('#backup-drive')).toBeVisible();
 // Refused by Google: nothing recorded, clear message.
 await page.fill('#backup-pass','un-mot-de-passe-long');await page.fill('#backup-pass2','un-mot-de-passe-long');
 await page.evaluate(()=>{window.__denyNext=true;});
 await page.click('#backup-drive');
 await expect(page.locator('#backup-msg')).toContainText('Google n’a pas donné l’accès');
 expect(uploads.length).toBe(0);
 expect(await page.evaluate(()=>window.__backupConfirmed||0)).toBe(0);
 // Allowed: one click, the encrypted file lands in the DZOFT folder, then the backup is recorded.
 await page.click('#backup-drive');
 await expect(page.locator('#backup-msg')).toContainText('Sauvegarde enregistrée dans Google Drive');
 await expect(page.locator('#backup-msg a')).toHaveAttribute('href','https://drive.google.com/file/d/file-1/view');
 expect(await page.evaluate(()=>window.__scope)).toBe('https://www.googleapis.com/auth/drive.file');
 expect(folderCreated).toBe(1);expect(uploads.length).toBe(1);
 expect(uploads[0]).toContain('"parents":["folder-1"]');
 expect(uploads[0]).toContain('dzoft-backup-encrypted');
 expect(uploads[0]).not.toContain('Synthetic Test Customer');
 await expect.poll(()=>page.evaluate(()=>window.__backupConfirmed||0)).toBe(1);
 await expect(page.locator('#backup-pass')).toHaveValue('');
 if(testInfo.project.name.includes('mobile')){
  const w=await page.evaluate(()=>({s:document.documentElement.scrollWidth,v:document.documentElement.clientWidth}));
  expect(w.s).toBeLessThanOrEqual(w.v+4);
 }
 expect(errors).toEqual([]);
});

test('Google Drive backup recovers when Google’s script failed to load once',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__gcid='123456789012-abcdef123.apps.googleusercontent.com';});
 let scriptLoads=0;
 // First request for Google's script fails (network), the next one works and defines a simulated Google.
 await page.context().route('https://accounts.google.com/**',r=>{scriptLoads++;
  if(scriptLoads===1)return r.abort('failed');
  return r.fulfill({status:200,contentType:'application/javascript',body:"window.google={accounts:{oauth2:{initTokenClient:function(c){return {requestAccessToken:function(){setTimeout(function(){c.callback({access_token:'synthetic-token'});},10);}};}}}};"});});
 await page.context().route('https://www.googleapis.com/**',r=>{const url=r.request().url();
  if(url.includes('/upload/'))return r.fulfill({json:{id:'f',name:'x.dzoftbak',webViewLink:'https://drive.google.com/file/d/f/view'}});
  return r.fulfill({json:r.request().method()==='GET'?{files:[{id:'folder-1'}]}:{id:'folder-1'}});});
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await page.locator('#settings-backup summary').first().click();
 await expect(page.locator('#backup-drive')).toBeVisible();
 await expect.poll(()=>scriptLoads).toBe(1);
 await page.fill('#backup-pass','un-mot-de-passe-long');await page.fill('#backup-pass2','un-mot-de-passe-long');
 await page.click('#backup-drive');
 await expect(page.locator('#backup-msg')).toContainText('pas encore fini de se charger');
 // That click restarted the loading; the next click succeeds.
 await expect.poll(()=>scriptLoads).toBe(2);
 await expect.poll(()=>page.evaluate(()=>!!(window.google&&window.google.accounts))).toBe(true);
 await page.click('#backup-drive');
 await expect(page.locator('#backup-msg')).toContainText('Sauvegarde enregistrée dans Google Drive');
 expect(errors).toEqual([]);
});

test('Price list lives on the Catalogue page; the project calculator links to it',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/catalogue',{waitUntil:'domcontentloaded'});
 const box=page.locator('#dzoft-prices');
 await expect(box).toBeVisible();
 await expect(box.locator('[data-tier-price]')).toHaveCount(2);
 await expect(box.locator('[data-block-price]').first()).toBeVisible(); // seeded from the versioned catalogue + owner items
 await expect(box.locator('[data-block-label]').first()).toBeVisible();
 await expect(box.locator('[data-default-price]')).toHaveValue('25');
 // Read-only fixture: saving reports an error instead of pretending it worked.
 await box.locator('[data-tier-save]').click();
 await expect(box.locator('.dzoft-change-message')).toContainText(/Read-only fixture/);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211#billing/new-extra',{waitUntil:'domcontentloaded'});
 const dialog=page.locator('#dzoft-owner-changes');
 await expect(dialog.locator('.dzoft-change-new[data-new-proposal]')).toHaveAttribute('open','');
 await expect(dialog.locator('.dzoft-price-link a')).toHaveAttribute('href','./#/catalogue');
 await expect(dialog.locator('[data-tier-save]')).toHaveCount(0);
 expect(errors).toEqual([]);
});

test('The project page has the dashboard menu and a way back to Projets',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q,{waitUntil:'domcontentloaded'});
 const side=page.locator('#dzoft-editor-sidebar');
 await expect(side.locator('a[aria-current="page"]')).toHaveAttribute('href','./#/projets');
 await expect(side.locator('nav a')).toHaveCount(10); // flat navigation: 10 incl. Assistant
 await expect(side).toContainText('Argent');
 await expect(page.locator('#suivi-back')).toHaveText(/Projets/);
 await expect(page.locator('#ttl')).toHaveText(/^Projet · D-SYNTHETIC-001/);
 expect(errors).toEqual([]);
});

test('Dashboard shows money at a glance and one to-do list, without the old shortcut and selected-project panels',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const stats=page.locator('#sd-stats');
 await expect(stats).toContainText(/Déjà encaissé|Received and verified/);
 await expect(stats).toContainText(/ce mois-ci|this month/);
 await expect(stats).toContainText(/Prêt à facturer|Ready to invoice/);
 await expect(stats).toContainText(/Rien en attente|Nothing waiting/);
 await expect(page.locator('#sd-actions-title')).toHaveText(/À faire|To do/);
 await expect(page.locator('#v-dash .sd-shortcuts')).toHaveCount(0);
 await expect(page.locator('#sd-project-select')).toHaveCount(0);
 const over=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
 expect(over).toBe(false);
 expect(errors).toEqual([]);
});

test('Admin polish: no repeated summary line on the project page, a quiet bin count',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q,{waitUntil:'domcontentloaded'});
 // The next step is shown once (above the tabs), the balance once (in the money tiles).
 await expect(page.locator('.project-overview-money, .project-overview-line')).toHaveCount(0);
 await expect(page.locator('#ps-summary .ps-next')).toHaveCount(1);
 await expect(page.locator('#ps-summary .ps-card')).toHaveCount(3);
 // One way into an extra on the project page: the action at the top, not a second button in the summary.
 await expect(page.locator('#ps-summary [data-ps-new-extra]')).toHaveCount(0);
 await expect(page.locator('[data-workspace-action="extra"]')).toHaveCount(1);
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('[data-workspace-action="extra"]').click();
 await expect(page.locator('#project-panel-billing')).toBeVisible();
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const bin=page.locator('#app .side [data-count-for="parametres"]');
 if(await bin.count()&&await bin.isVisible()){
  const bg=await bin.evaluate(e=>getComputedStyle(e).backgroundColor);
  expect(bg).not.toBe('rgb(255, 90, 106)');
 }
 expect(errors).toEqual([]);
});

test('Phone bar shows five main entries and « Plus » opens the rest',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Only the phone layout has the bar');
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const bar=page.locator('#app .side.dzoft-v6-nav');
 await expect(bar.locator('.dzoft-v6-link:visible')).toHaveCount(5);
 await expect(bar.locator('[data-route="comptabilite"]')).toBeHidden();
 const more=bar.locator('.dzoft-v6-more');
 await expect(more).toBeVisible();
 await more.click();
 await expect(more).toHaveAttribute('aria-expanded','true');
 await expect(bar.locator('[data-route="comptabilite"]')).toBeVisible();
 await bar.locator('[data-route="comptabilite"]').click();
 await expect(page).toHaveURL(/#\/comptabilite$/);
 await expect(more).toHaveAttribute('aria-expanded','false');
 await expect(bar.locator('[data-route="comptabilite"]')).toBeHidden();
 expect(errors).toEqual([]);
});

test('Project documents: contract, invoices and payments first, with archived invoice PDFs',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1#documents',{waitUntil:'domcontentloaded'});
 const box=page.locator('#ps-docs');
 await expect(box.locator('.ps-doc-group').first()).toHaveText(/Contrat|Contract/);
 await expect(box).toContainText(/Factures|Invoices/);
 await expect(box).toContainText(/Paiements reçus|Payments received/);
 await expect(box.locator('[data-ps-file]')).toHaveCount(3);
 await expect(box.locator('[data-ps-doc="receipt"]')).toHaveCount(2);
 // « réglée » comes from recorded payments: the 700 € invoice has none.
 await expect(box.locator('.ps-doc',{hasText:'F-2026-0003'})).toContainText(/à régler|to pay/);
 await expect(box.locator('.ps-doc',{hasText:'F-2026-0001'})).toContainText(/réglée|paid/);
 const [download]=await Promise.all([page.waitForEvent('download'),box.locator('[data-ps-doc="quote"]').click()]);
 expect(download.suggestedFilename()).toMatch(/^Devis-signe-.*\.pdf$/);
 expect(errors).toEqual([]);
});

test('One project page: summary, five tabs, signed extras only, official documents and the old address',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('.project-focus-tab')).toHaveText(['Vue d’ensemble','Travaux et demandes','Paiements','Documents','Messages']);
 const summary=page.locator('#ps-summary');
 await expect(summary).toContainText('Synthetic Test Customer');
 // Simpler overview (14 Dec 2026): one « next action », then work, payments and latest updates.
 await expect(summary.locator('.ps-next')).toContainText('Prochaine action');
 const rows=summary.locator('.ps-row');
 // Agreed amount = signed quote 1 500 + signed extra 200; the unsigned proposal is shown apart, never added.
 await expect(rows.nth(0)).toContainText('Montant convenu');
 await expect(rows.nth(0)).toContainText('1 700');
 await expect(rows.nth(0)).toContainText('200');
 await expect(rows.nth(1)).toContainText('non signés');
 await expect(rows.nth(1)).toContainText('500');
 await expect(rows.nth(2)).toContainText('800');
 // 1 500 + 200 (signed, not yet invoiced) − 800 received = 900, not the server's invoice-based 700.
 await expect(rows.nth(3)).toContainText('Reste à recevoir');
 await expect(rows.nth(3)).toContainText('900');
 // The buttons of the overview only open the right tab.
 await summary.locator('[data-ps-go="billing"]').last().click();
 await expect(page.locator('.project-focus-tab[aria-selected="true"]')).toHaveText('Paiements');
 await page.locator('[data-project-tab="overview"]').click();
 // Steps are edited in place on the page: the overview follows when it is shown again, without a reload.
 // An older invoice marked paid with no payment row is already counted by the server: never a « payment expected ».
 await page.evaluate(()=>{const Q=window.DzoftProjectData.Q;Q.steps=[{t:'Étape A',done:true},{t:'Étape B',done:false}];Q.invoices=[{id:'old',num:'F-OLD',amt:300,paid:true}];});
 await page.locator('[data-project-tab="documents"]').click();
 await page.locator('[data-project-tab="overview"]').click();
 // (this sample has a draft extra, which comes before the next step in « Prochaine action »)
 await expect(summary.locator('.ps-card').first()).toContainText('Étape B');
 await expect(summary.locator('.ps-next')).not.toContainText('Paiement attendu');
 await expect(summary.locator('.ps-card').first()).toContainText('1 étapes terminées sur 2');
 // A payment the client reported is to verify, never to chase.
 await page.evaluate(()=>{const Q=window.DzoftProjectData.Q;Q.invoices=[{id:'rep',num:'F-REP',amt:300,paid:false,payment_reported_at:'2026-12-01T10:00:00Z'}];});
 await page.locator('[data-project-tab="documents"]').click();
 await page.locator('[data-project-tab="overview"]').click();
 await expect(summary.locator('.ps-next')).toContainText('Paiement annoncé par le client, à vérifier');
 await expect(summary.locator('.ps-next')).toContainText('Vérifier le paiement');
 await expect(summary.locator('.ps-next')).not.toContainText('relance');
 // A payment recorded without its invoice (21 Dec 2026): the money is in, so never a reminder; the action is to attach it.
 const loose=await page.evaluate(async()=>{const D=window.DzoftProjectData;
  const Q=Object.assign({},D.Q,{invoices:[{id:'bal',num:'F-BAL',amt:300,paid:false}]});
  const sb={rpc:(name)=>Promise.resolve(name==='project_tracking'?{receipts:[{id:'loose',amount:300,received_on:'2026-12-19',invoice_id:null}],credit_notes:[]}:[])};
  window.DzoftProjectSummary.update(Object.assign({},D,{Q:Q,sb:sb}));await new Promise(r=>setTimeout(r,50));
  const n=window.DzoftProjectSummary.next();window.DzoftProjectSummary.update(D);return n;});
 expect(loose.title).toBe('Paiement à associer à sa facture');
 expect(loose.sub).toContain('F-BAL');
 expect(loose.button).toBe('Associer le paiement');
 await expect(summary).toContainText('Application web installable');
 await expect(summary.locator('.ps-wait')).toContainText('Synthetic pending proposal');
 // Documents: contract, the signed extra (not the proposal), the two payment receipts.
 await page.locator('.project-focus-tab',{hasText:'Documents'}).click();
 const docs=page.locator('#ps-docs');
 await expect(docs).toContainText('Devis signé n° D-SYNTHETIC-001');
 await expect(docs).toContainText('D-SYNTHETIC-001-C1');
 await expect(docs).not.toContainText('Synthetic pending proposal');
 await expect(docs.locator('[data-ps-doc="receipt"]')).toHaveCount(2);
 const download=page.waitForEvent('download');
 await docs.locator('[data-ps-doc="quote"]').click();
 expect((await download).suggestedFilename()).toMatch(/^Devis-signe-D-SYNTHETIC-001/);
 await expect(page.locator('#c-docs')).toBeVisible();
 // « Ajouter un supplément » opens the priced proposal form in Argent.
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('[data-workspace-action="extra"]').click();
 await expect(page.locator('.project-focus-tab[aria-selected="true"]')).toHaveText('Paiements');
 await expect(page.locator('#dzoft-owner-changes .dzoft-change-new[data-new-proposal]')).toHaveAttribute('open','');
 // The old address opens the matching tab.
 await page.goto('admin/projet.html?q='+q+'#documents',{waitUntil:'domcontentloaded'});
 await expect(page).toHaveURL(/suivi\.html\?q=0f1e2d3c-4b5a-4697-8877-665544332211#documents$/);
 await expect(page.locator('.project-focus-tab[aria-selected="true"]')).toHaveText('Documents');
 if(testInfo.project.name.includes('mobile')){
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
 }
 expect(errors).toEqual([]);
});

test('Client phone: the invoice window fills in the number of the client record and saves nothing more',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1&phoneFixture=1',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{window.__opened=[];window.open=(u)=>{window.__opened.push(String(u));return {opener:null,closed:false,close(){}};};});
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('#invs .invr').filter({hasText:'F-2026-0003'}).locator('[data-a="invoice-send"]').click();
 const d=page.locator('#invoice-send');
 await expect(d.locator('[data-phone]')).toHaveValue('+33698765432');
 await d.locator('[data-wa-open]').click();
 await expect.poll(()=>page.evaluate(()=>window.__opened.length)).toBe(1);
 expect(await page.evaluate(()=>window.__opened[0])).toMatch(/^https:\/\/wa\.me\/33698765432\?text=/);
 // The record already has a phone: it is never overwritten.
 expect(await page.evaluate(()=>window.__phoneSaves||[])).toEqual([]);
});

test('Livrables: a video preview and final file are stored privately, the download waits for the chosen invoice',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1&deliverableFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="documents"]').click();
 const card=page.locator('#c-deliverables');
 await expect(card).toBeVisible();
 await expect(card).toContainText('Aucun livrable');
 await card.locator('.dv-new>summary').click();
 const mp4={name:'video.mp4',mimeType:'video/mp4',buffer:Buffer.from('fake mp4')};
 await card.locator('[data-dv-title]').fill('Vidéo de présentation');
 await card.locator('[data-dv-inv]').selectOption('unpaid-final');
 await card.locator('[data-dv-preview-file]').setInputFiles(mp4);
 await card.locator('[data-dv-final-file]').setInputFiles(mp4);
 await card.locator('[data-dv-save]').click();
 await expect.poll(()=>page.evaluate(()=>(window.__dvSaves||[]).length)).toBe(1);
 const saved=await page.evaluate(()=>window.__dvSaves[0][0]);
 expect(saved).toMatchObject({t:'Vidéo de présentation',inv:'unpaid-final'});
 expect(saved.preview).toMatch(/^u\/livrables\/0f1e2d3c-4b5a-4697-8877-665544332211\/[0-9a-f-]{8}-apercu\.mp4$/);
 expect(saved.final).toMatch(/-final\.mp4$/);
 expect(await page.evaluate(()=>window.__uploads.map(u=>u[1]))).toEqual(['video/mp4','video/mp4']);
 await expect(card.locator('.dv-admin li')).toContainText('après la facture n° F-2026-0003');
 await expect(card.locator('.dv-state')).toHaveText('Téléchargement verrouillé');
 // A flyer (21 Dec 2026): image preview, PDF final, each stored with its own type.
 await card.locator('[data-dv-title]').fill('Flyer recto');
 await card.locator('[data-dv-preview-file]').setInputFiles({name:'flyer.png',mimeType:'image/png',buffer:Buffer.from('x')});
 await card.locator('[data-dv-final-file]').setInputFiles({name:'flyer.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF')});
 await card.locator('[data-dv-save]').click();
 await expect.poll(()=>page.evaluate(()=>(window.__dvSaves||[]).length)).toBe(2);
 const flyer=await page.evaluate(()=>window.__dvSaves[1].slice(-1)[0]);
 expect(flyer.preview).toMatch(/-apercu\.png$/);expect(flyer.final).toMatch(/-final\.pdf$/);
 expect(await page.evaluate(()=>window.__uploads.map(u=>u[1]))).toEqual(['video/mp4','video/mp4','image/png','application/pdf']);
 // Any other file is refused before anything is sent.
 await card.locator('.dv-new>summary').click().catch(()=>{});
 if(!(await card.locator('[data-dv-preview-file]').isVisible()))await card.locator('.dv-new>summary').click();
 await card.locator('[data-dv-preview-file]').setInputFiles({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('x')});
 await card.locator('[data-dv-final-file]').setInputFiles([]);
 await card.locator('[data-dv-save]').click();
 await expect(card.locator('[data-dv-out]')).toContainText('MP4, PDF, PNG ou JPG');
 expect(await page.evaluate(()=>window.__uploads.length)).toBe(4);
 expect(errors).toEqual([]);
});

test('Invoice send window prepares editable Outlook and WhatsApp drafts without sending',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{window.__opened=[];window.open=(u)=>{window.__opened.push(String(u));return {opener:null,closed:false,close(){}};};});
 await page.locator('[data-project-tab="billing"]').click();
 const final=page.locator('#invs .invr').filter({hasText:'F-2026-0003'});
 await expect(final.locator('[data-a="invoice-send"]')).toBeVisible();
 await final.locator('[data-a="invoice-send"]').click();
 const d=page.locator('#invoice-send');
 await expect(d).toBeVisible();
 await expect(d.locator('[data-subject]')).toHaveValue(/Facture F-2026-0003/);
 await expect(d.locator('[data-msg]')).toHaveValue(/facture n° F-2026-0003 d’un montant de 700,00.*en pièce jointe \(PDF\)/);
 await expect(d.locator('[data-msg]')).toHaveValue(/Vous pouvez aussi la retrouver dans votre espace client[\s\S]*espace\/\?projet=0f1e2d3c-4b5a-4697-8877-665544332211&facture=unpaid-final&inscription=1/);
 await expect(d.locator('[data-pdf-state]')).toContainText('PDF prêt : F-2026-0003.pdf');
 await d.locator('[data-lang]').selectOption('en');
 await expect(d.locator('[data-msg]')).toHaveValue(/Here is your invoice F-2026-0003 for €700\.00[\s\S]*attached as a PDF[\s\S]*You can also find it in your client area/);
 await d.locator('[data-lang]').selectOption('fr');
 await page.screenshot({path:testInfo.outputPath('invoice-send.png')});
 const before=await page.evaluate(()=>window.__syntheticCalls.length);
 await d.locator('[data-recipient]').fill('demo@example.com');
 await d.locator('[data-outlook]').click();
 await expect(d.locator('[data-out]')).toContainText('Brouillon ouvert');
 await expect.poll(()=>page.evaluate(()=>window.__opened.length)).toBe(1);
 await d.locator('[data-phone]').fill('06 12 34 56 78');
 const saved=page.waitForEvent('download');
 await d.locator('[data-wa-open]').click();
 expect((await saved).suggestedFilename()).toBe('F-2026-0003.pdf');
 await expect(d.locator('[data-out]')).toContainText('WhatsApp prêt');
 const opened=await page.evaluate(()=>window.__opened);
 expect(opened).toHaveLength(2);
 expect(opened[0]).toMatch(/^https:\/\/outlook\.live\.com\/mail\/0\/deeplink\/compose\?to=demo%40example\.com/);
 expect(opened[1]).toMatch(/^https:\/\/wa\.me\/33612345678\?text=/);
 // The number typed once is kept on the client record, which had none.
 await expect.poll(()=>page.evaluate(()=>window.__phoneSaves||[])).toEqual(['06 12 34 56 78']);
 expect(decodeURIComponent(opened[1].split('text=')[1])).toContain('F-2026-0003');
 const calls=await page.evaluate(n=>window.__syntheticCalls.slice(n),before);
 expect(JSON.stringify(calls)).not.toMatch(/emailAt|process-notification-outbox|invoice_shared/);
 expect(await page.evaluate(()=>(window.__fnCalls||[]).filter(c=>c.name==='send-invoice').length)).toBe(0);
 await d.locator('[data-later]').click();
 await expect(d).toHaveCount(0);
 if(testInfo.project.name.includes('mobile')){
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
 }
 expect(errors).toEqual([]);
});

test('Extra calculator: « Du … Au … » dates and a commercial discount in percent, recalculated with the lines',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('[data-workspace-action="extra"]').click();
 const form=page.locator('#dzoft-owner-changes form[data-change-offer]').first();
 await expect(form.locator('input[name="since"]')).toBeVisible();
 await expect(form.locator('input[name="until"]')).toBeVisible();
 // An end date before the start date is refused with a message.
 await form.locator('input[name="since"]').fill('2026-11-14');
 await form.locator('input[name="until"]').fill('2026-11-10');
 await form.locator('[data-calc-journal]').click();
 await expect(form.locator('[data-calc-summary]')).toContainText('avant la date « Du »');
 const rows=form.locator('[data-line]');
 await rows.first().locator('[name=label]').fill('Page supplémentaire');
 await rows.first().locator('[name=qty]').fill('2');
 await rows.first().locator('[name=price]').fill('100');
 await form.locator('[data-calc-add-line]').click();
 await rows.nth(1).locator('[name=label]').fill('Formulaire');
 await rows.nth(1).locator('[name=price]').fill('50');
 await form.locator('[data-calc-discount]').click();
 const disc=form.locator('[data-discount]');
 await disc.locator('[name=pct]').fill('10');
 // 2 × 100 + 50 = 250; 10 % = 25; total 225.
 await expect(disc.locator('[data-line-total]')).toContainText('25,00');
 await expect(form.locator('[data-calc-total]')).toContainText('225,00');
 // Changing an item updates the discount: 2 × 100 + 150 = 350; 10 % = 35; total 315.
 await rows.nth(1).locator('[name=price]').fill('150');
 await expect(disc.locator('[data-line-total]')).toContainText('35,00');
 await expect(form.locator('[data-calc-total]')).toContainText('315,00');
 await disc.scrollIntoViewIfNeeded();
 await page.screenshot({path:testInfo.outputPath('discount-percent.png')});
 if(testInfo.project.name.includes('mobile')){
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
 }
 expect(errors).toEqual([]);
});

test('Invoice credit note: « Annuler ou réduire (avoir) » with full/partial and reason, then listed with its PDF',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 const final=page.locator('#invs .invr').filter({hasText:'F-2026-0003'});
 const btn=final.locator('[data-a="credit-note"]');
 await expect(btn).toBeVisible();
 // Paid invoices have nothing left to cancel.
 await expect(page.locator('#invs .invr').filter({hasText:'F-2026-0001'}).locator('[data-a="credit-note"]')).toHaveCount(0);
 await btn.click();
 const d=page.locator('#credit-note-dialog');
 await expect(d).toBeVisible();
 await expect(d).toContainText('la loi demande un avoir');
 await expect(d).toContainText('reste : 700,00');
 // Cancel closes without issuing anything.
 await d.locator('[data-cancel]').click();
 await expect(d).toHaveCount(0);
 expect(await page.evaluate(()=>window.__creditArgs||null)).toBeNull();
 await btn.click();
 await d.locator('[name=kind][value=part]').check();
 await expect(d.locator('[name=effect][value=reissue]')).toBeDisabled();
 await d.locator('[name=amount]').fill('800');
 await d.locator('[name=reason]').fill('Remise accordée pour le retard');
 await d.locator('[data-go]').click();
 await expect(d.locator('[data-out]')).toContainText('entre 0,01');
 await d.locator('[name=amount]').fill('50');
 await page.screenshot({path:testInfo.outputPath('credit-dialog.png')});
 await d.locator('[data-go]').click();
 await expect(d).toHaveCount(0);
 const args=await page.evaluate(()=>window.__creditArgs);
 expect(args).toMatchObject({p_invoice:'unpaid-final',p_amount:50,p_effect:'reduce',p_reason:'Remise accordée pour le retard'});
 expect(args.p_request_key).toMatch(/^[0-9a-f-]{36}$/);
 await expect(final.locator('.invoice-credits')).toContainText('A-2026-0001');
 await expect(final.locator('.invoice-credits')).toContainText('50,00');
 const download=page.waitForEvent('download');
 await final.locator('[data-a="credit-pdf"]').click();
 expect((await download).suggestedFilename()).toBe('Avoir-A-2026-0001.pdf');
 await page.screenshot({path:testInfo.outputPath('credit-listed.png')});
 if(testInfo.project.name.includes('mobile')){
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
 }
 expect(errors).toEqual([]);
});

test('Calculator « Annuler » clears the lines and closes the form without saving anything',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('[data-workspace-action="extra"]').click();
 const det=page.locator('#dzoft-owner-changes .dzoft-change-new[data-new-proposal]');
 await expect(det).toHaveAttribute('open','');
 const form=det.locator('form[data-change-offer]');
 // Pre-filled line, as one added from the price list or the journal (values in the HTML attributes).
 await form.evaluate(f=>{const r=f.querySelector('[data-line]');r.querySelector('[name=label]').setAttribute('value','Ligne de la liste');r.querySelector('[name=price]').setAttribute('value','80');r.dataset.when='2026-11-10';r.querySelector('[data-line-detail]').textContent='Note de la liste';});
 await form.locator('[data-line] [name=label]').first().fill('Page supplémentaire');
 await form.locator('[data-line] [name=price]').first().fill('120');
 await expect(form.locator('[data-calc-total]')).toContainText('120,00');
 const before=await page.evaluate(()=>window.__syntheticCalls.filter(c=>/create_priced|price_change/.test(c)).length);
 await form.locator('[data-form-cancel="calc"]').click();
 await expect(det).not.toHaveAttribute('open','');
 await expect(form.locator('[data-line]')).toHaveCount(1);
 await expect(form.locator('[data-line] [name=label]').first()).toHaveValue('');
 await expect(form.locator('[data-calc-total]')).toContainText('0,00');
 // The fresh line keeps no note or date from the removed one.
 await expect(form.locator('[data-line] [data-line-detail]').first()).toHaveText('');
 expect(await form.locator('[data-line]').first().getAttribute('data-when')).toBe('');
 // A later reset must not bring the pre-filled line back.
 await form.evaluate(f=>f.reset());
 await expect(form.locator('[data-line] [name=label]').first()).toHaveValue('');
 await expect(form.locator('[data-line] [name=price]').first()).toHaveValue('');
 expect(await page.evaluate(()=>window.__syntheticCalls.filter(c=>/create_priced|price_change/.test(c)).length)).toBe(before);
 expect(errors).toEqual([]);
});

test('An unsent draft extra can be edited in place: add a line and a 30 % discount, same number, still a draft',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&draftFixture=1#billing/c-changes',{waitUntil:'domcontentloaded'});
 const card=page.locator('#dzoft-owner-changes [data-change-card="33333333-3333-4333-8333-333333333333"]');
 await expect(card).toContainText('400,00');
 const edit=card.locator('details.dzoft-change-edit');
 await expect(edit.locator('summary')).toHaveText(/Modifier ce brouillon|Edit this draft/);
 await edit.locator('summary').click();
 const form=edit.locator('form[data-change-offer][data-edit]');
 await expect(form.locator('[data-line]')).toHaveCount(4);
 await expect(form.locator('[data-calc-total]')).toContainText('400,00');
 await expect(form.locator('[name=done]')).toBeChecked();
 // Cancel puts the saved lines back.
 await form.locator('[data-line]').first().locator('[data-line-remove]').click();
 await expect(form.locator('[data-line]')).toHaveCount(3);
 await form.locator('[data-form-cancel="calc"]').click();
 await expect(edit).not.toHaveAttribute('open','');
 await expect(form.locator('[data-line]')).toHaveCount(4);
 await expect(form.locator('[data-calc-total]')).toContainText('400,00');
 // Edit: add a 100 € line and a 30 % discount → 500 − 150 = 350.
 await edit.locator('summary').click();
 await form.locator('[data-calc-add-line]').click();
 const last=form.locator('[data-line]').last();
 await last.locator('[name=label]').fill('Comptes professionnels');
 await last.locator('[name=price]').fill('100');
 await form.locator('[data-calc-discount]').click();
 await form.locator('[data-discount] [name=pct]').fill('30');
 await expect(form.locator('[data-calc-total]')).toContainText('350,00');
 await form.locator('button[type=submit]').click();
 await expect.poll(()=>page.evaluate(()=>window.__priceArgs&&window.__priceArgs.p_request)).toBe('33333333-3333-4333-8333-333333333333');
 const args=await page.evaluate(()=>window.__priceArgs);
 expect(args.p_lines.find(l=>/Remise commerciale/.test(l.label))).toMatchObject({qty:1,price:-150});
 expect(args.p_lines.find(l=>l.label==='Logo plus grand').source).toBe('j1');
 expect(args.p_already_done).toBe(true);
 expect(args.p_lines.reduce((n,l)=>n+l.qty*l.price,0)).toBe(350);
 await expect(card).toContainText('350,00');
 await expect(card).toContainText('D-SYNTHETIC-001-C1');
 await expect(card.locator('[data-change-send]')).toBeVisible();
 expect(errors).toEqual([]);
});
test('Project page menu on a phone: closed = unreachable, open = focus inside, Escape gives focus back',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Only the mobile layout is relevant');
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 const aside=page.locator('#dzoft-editor-sidebar'),toggle=page.locator('.dzoft-editor-menu-toggle');
 await expect(toggle).toBeVisible();
 // Closed: the off-screen menu is inert (no keyboard focus, hidden from screen readers).
 expect(await aside.evaluate(a=>a.inert)).toBe(true);
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await toggle.click();
 await expect(toggle).toHaveAttribute('aria-expanded','true');
 expect(await aside.evaluate(a=>a.inert)).toBe(false);
 await expect(aside.locator('a[href]').first()).toBeFocused();
 // Tab stays inside the open menu.
 const count=await aside.locator('a[href]').count();
 for(let i=0;i<count;i++)await page.keyboard.press('Tab');
 expect(await page.evaluate(()=>document.getElementById('dzoft-editor-sidebar').contains(document.activeElement))).toBe(true);
 await page.keyboard.press('Escape');
 await expect(toggle).toHaveAttribute('aria-expanded','false');
 await expect(toggle).toBeFocused();
 expect(await aside.evaluate(a=>a.inert)).toBe(true);
 await expect(page.locator('.dzoft-editor-overlay')).toBeHidden();
 expect(errors).toEqual([]);
});

test('Payments tab: three chips show one block at a time; buttons that aim at a block show it first',async({page})=>{
 await syntheticOwner(page);
 const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1&invoiceFixture=1#billing',{waitUntil:'domcontentloaded'});
 const chips=page.locator('.money-parts [data-money-part]'),inv=page.locator('#c-inv'),extras=page.locator('#c-changes'),care=page.locator('#c-care');
 await expect(chips).toHaveCount(3);
 await expect(chips.nth(0)).toHaveAttribute('aria-pressed','true');
 await expect(inv).toBeVisible();await expect(extras).toBeHidden();await expect(care).toBeHidden();
 // The reminder button of the unpaid invoice is still one tap away, in the first block.
 await expect(page.locator('#c-inv button',{hasText:'Relancer le paiement'}).first()).toBeVisible();
 await chips.nth(1).click();
 await expect(extras).toBeVisible();await expect(inv).toBeHidden();await expect(care).toBeHidden();
 await expect(chips.nth(1)).toHaveAttribute('aria-pressed','true');
 await chips.nth(2).click();
 await expect(care).toBeVisible();await expect(inv).toBeHidden();await expect(extras).toBeHidden();
 // « Enregistrer un paiement » brings the invoices block back; « Ajouter un supplément » the extras block.
 await page.locator('#project-panel-billing [data-workspace-action="payment"]').click();
 await expect(inv).toBeVisible();await expect(chips.nth(0)).toHaveAttribute('aria-pressed','true');
 await page.locator('#project-panel-billing [data-workspace-action="extra"]').click();
 await expect(extras).toBeVisible();await expect(chips.nth(1)).toHaveAttribute('aria-pressed','true');
 // The chosen block survives a redraw of the project (suivi.html sets each block's availability on every render).
 await chips.nth(1).click();
 await page.evaluate(()=>{const b=document.getElementById('c-inv');b.hidden=false;document.getElementById('c-changes').hidden=false;});
 await expect(inv).toBeHidden();await expect(extras).toBeVisible();
 // An overview button opens Payments on the block it talks about, whatever chip was chosen before.
 await page.locator('[data-project-tab="overview"]').click();
 const relance=page.locator('#project-panel-overview [data-ps-go="billing"][data-ps-part="invoices"]').first();
 await relance.click();
 await expect(inv).toBeVisible();await expect(chips.nth(0)).toHaveAttribute('aria-pressed','true');
 // The tab is much shorter than before, and switching chips wrote nothing.
 await chips.nth(0).click();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 expect(writes).toEqual([]);expect(errors).toEqual([]);
});

test('Project timeline: one private list, newest first, with filters; nothing is written',async({page})=>{
 await syntheticOwner(page);
 const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.method()!=='GET'&&/supabase/.test(r.url()))writes.push(r.url());});
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1&invoiceFixture=1#work',{waitUntil:'domcontentloaded'});
 const feed=page.locator('#pa-feed');
 await expect(feed).toBeVisible();
 await expect(feed.locator('h3')).toHaveText('Fil du projet');
 await expect(feed).toContainText('Paiement reçu : 350,00 € · virement');
 await expect(feed).toContainText('Client informé par e-mail');
 const before=await feed.locator('.pa-item').count();expect(before).toBeGreaterThan(1);
 // Newest first.
 const days=await feed.locator('.pa-day').allTextContents();expect(days.length).toBeGreaterThan(1);
 await feed.locator('[data-pa-filter="private"]').click();
 await expect(feed.locator('[data-pa-filter="private"]')).toHaveAttribute('aria-pressed','true');
 await expect(feed.locator('.pa-item')).toHaveCount(1);
 await expect(feed.locator('.pa-tag').first()).toContainText('Journal');
 await feed.locator('[data-pa-filter="all"]').click();
 await expect(feed.locator('.pa-item')).toHaveCount(before);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 expect(writes).toEqual([]);expect(errors).toEqual([]);
});

test('Project timeline: real event names, payments matched by receipt, this project’s messages, e-mail notes, journal refresh',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1&invoiceFixture=1#work',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#pa-feed')).toBeVisible();
 const r=await page.evaluate(()=>{
  const d=window.DzoftProjectData,qid=d.Q.id,save=Object.assign({},d);
  Object.assign(d,{
   events:[
    {id:'e1',event_key:'receipt:r1',event_type:'payment_received',summary:'Paiement reçu (événement)',created_at:'2026-12-10T09:00:00Z'},
    {id:'e2',event_key:'k2',event_type:'client_step_validated',summary:'Étape validée par le client',created_at:'2026-12-09T09:00:00Z'},
    {id:'e3',event_key:'k3',event_type:'change_signed',summary:'Supplément signé',created_at:'2026-12-08T09:00:00Z'},
    {id:'e4',event_key:'k4',event_type:'owner_message',summary:'Message',message_id:'m1',created_at:'2026-12-07T09:00:00Z'}],
   outbox:[{event_id:'e4',recipient_role:'client',status:'sent'},{event_id:'e1',recipient_role:'owner',status:'sent'}],
   msgs:[{id:'m1',author:'moi',body:'Réponse de ce projet',quote_id:qid,created_at:'2026-12-07T09:00:00Z'},
         {id:'m2',author:'client',body:'Message d’un autre projet',quote_id:'other-project',created_at:'2026-12-06T09:00:00Z'},
         {id:'m3',author:'client',body:'Message sans projet',quote_id:null,created_at:'2026-12-05T09:00:00Z'}],
   TRK:{receipts:[{id:'r1',amount:100,received_on:'2026-12-01',method:'transfer'},{id:'r2',amount:50,received_on:'2026-12-10',method:'cash'}]}
  });
  const items=window.DzoftProjectActivity.items();
  const out={
   texts:items.map(x=>x.text),
   client:items.filter(x=>x.kind==='client').map(x=>x.text),
   replyNote:(items.find(x=>x.text==='Réponse de ce projet')||{}).note,
   paymentNote:(items.find(x=>x.text==='Paiement reçu (événement)')||{}).note
  };
  // Journal edited on the page: the timeline follows without reloading.
  d.Q.journal=(d.Q.journal||[]).concat([{d:'2026-12-11',k:'décision',t:'Nouvelle note du journal'}]);
  document.dispatchEvent(new CustomEvent('dzoft:project-data'));
  out.journalShown=document.getElementById('pa-feed').textContent.includes('Nouvelle note du journal');
  Object.assign(d,save);
  return out;
 });
 expect(r.client).toEqual(expect.arrayContaining(['Étape validée par le client','Supplément signé']));
 expect(r.texts.filter(t=>/100,00/.test(t))).toHaveLength(0);           // receipt r1 is announced by its event
 expect(r.texts.some(t=>/50,00/.test(t))).toBe(true);                    // receipt r2 has no event: listed
 expect(r.texts).toContain('Réponse de ce projet');
 expect(r.texts).toContain('Message sans projet');
 expect(r.texts).not.toContain('Message d’un autre projet');
 expect(r.replyNote).toBe('Client informé par e-mail');
 expect(r.paymentNote).toBe('');                                         // owner copy only: the client was not e-mailed
 expect(r.journalShown).toBe(true);
});

test('Same phone header and bottom bar on the project page and the quote editor as on the dashboard',async({page},testInfo)=>{
 test.skip(!testInfo.project.name.includes('mobile'),'Only the mobile layout is relevant');
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [url,current] of [['admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211','./#/projets'],['admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211','./#/devis']]){
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const bar=page.locator('.dzoft-editor-phonebar'),bottom=page.locator('.dzoft-editor-bottom'),more=bottom.locator('.dzoft-editor-more'),aside=page.locator('#dzoft-editor-sidebar');
  await expect(bar).toBeVisible();await expect(bar.locator('.dzoft-editor-menu-toggle')).toBeVisible();
  await expect(bottom).toBeVisible();
  expect(await bottom.locator('a').evaluateAll(a=>a.map(x=>x.getAttribute('href')))).toEqual(['./#/tableau-de-bord','./#/clients','./#/devis','./#/projets','./#/messages']);
  if(current)await expect(bottom.locator('a[aria-current="page"]')).toHaveAttribute('href',current);else await expect(bottom.locator('a[aria-current="page"]')).toHaveCount(0);
  // The bar never widens the page and sits at the bottom of the screen.
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  const box=await bottom.boundingBox(),view=page.viewportSize();expect(box.y+box.height).toBeLessThanOrEqual(view.height);expect(box.y).toBeGreaterThan(view.height-120);
  // « Plus » opens the full menu (seven entries); Escape closes it and gives focus back to « Plus ».
  await more.click();
  await expect(more).toHaveAttribute('aria-expanded','true');
  expect(await aside.evaluate(a=>a.inert)).toBe(false);
  await expect(aside.locator('nav a')).toHaveCount(10); // flat navigation: 10 incl. Assistant
  await expect(aside.locator('a[href]').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(more).toHaveAttribute('aria-expanded','false');await expect(more).toBeFocused();
  expect(await aside.evaluate(a=>a.inert)).toBe(true);
 }
 // A bottom-bar entry really leaves for the dashboard page.
 await page.locator('.dzoft-editor-bottom a[href="./#/messages"]').click();
 await expect(page).toHaveURL(/admin\/(index\.html)?#\/messages/);
 expect(errors).toEqual([]);
});

test('The phone bars stay hidden on a computer',async({page},testInfo)=>{
 test.skip(testInfo.project.name.includes('mobile'),'Desktop layout only');
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#dzoft-editor-sidebar')).toBeVisible();
 await expect(page.locator('.dzoft-editor-phonebar')).toBeHidden();
 await expect(page.locator('.dzoft-editor-bottom')).toBeHidden();
});

test('Project page menu on a computer stays reachable (never inert)',async({page},testInfo)=>{
 test.skip(testInfo.project.name.includes('mobile'),'Desktop layout only');
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 const aside=page.locator('#dzoft-editor-sidebar');
 await expect(aside).toBeVisible();
 expect(await aside.evaluate(a=>a.inert)).toBe(false);
 await expect(page.locator('.dzoft-editor-overlay')).toBeHidden();
});

test('Journal « Importer des lignes » › Annuler forgets the pasted text and saves nothing',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="work"]').click();
 await page.locator('details > summary').filter({hasText:'Journal privé du projet'}).first().click();
 const writes=[];
 page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});
 await page.locator('.jr-advanced > summary').click();
 await page.locator('#jr-paste').click();
 await page.locator('#jr-text').fill('2026-11-18 | fait | Test à ne pas garder');
 await page.locator('#jr-cancel').click();
 await expect(page.locator('#jr-bulk')).toBeHidden();
 await expect(page.locator('#jr-paste')).toBeFocused();
 await page.locator('#jr-paste').click();
 await expect(page.locator('#jr-text')).toHaveValue('');
 await expect(page.locator('#journal')).not.toContainText('Test à ne pas garder');
 expect(writes).toEqual([]);
});

test('Editing a draft keeps an older discount saved in euros exact until its percentage is changed',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&draftFixture=1&euroDiscount=1#billing/c-changes',{waitUntil:'domcontentloaded'});
 const edit=page.locator('#dzoft-owner-changes details.dzoft-change-edit');
 await edit.locator('summary').click();
 const form=edit.locator('form[data-edit]');
 // 100 € off 30 000 € is about 0,33 %: the editor must not turn it into 99 €.
 await expect(form.locator('[data-calc-total]')).toContainText('29 900,00');
 await form.locator('[name=timeline]').fill('+ 2 jours');
 await form.locator('button[type=submit]').click();
 await expect.poll(()=>page.evaluate(()=>!!window.__priceArgs)).toBe(true);
 let args=await page.evaluate(()=>window.__priceArgs);
 expect(args.p_lines[1]).toMatchObject({label:'Remise commerciale',qty:1,price:-100});
 // Typing a percentage switches the line to a percentage discount.
 await page.evaluate(()=>{window.__priceArgs=null;});
 await edit.locator('summary').click();
 await form.locator('[data-discount] [name=pct]').fill('10');
 await expect(form.locator('[data-calc-total]')).toContainText('27 000,00');
 await form.locator('button[type=submit]').click();
 await expect.poll(()=>page.evaluate(()=>!!window.__priceArgs)).toBe(true);
 args=await page.evaluate(()=>window.__priceArgs);
 expect(args.p_lines[1]).toMatchObject({label:'Remise commerciale (10 %)',price:-3000});
 expect(errors).toEqual([]);
});

test('« Préparer l’e-mail » opens Hotmail (Outlook.com) with the quote, not the default mail app',async({page})=>{
 await syntheticOwner(page);
 await page.addInitScript(()=>{window.__opened=[];window.open=(u,t)=>{window.__opened.push(u);return {opener:1};};});
 await page.goto('admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#b-mail')).toBeEnabled();
 await page.locator('#b-mail').click();
 await expect.poll(()=>page.evaluate(()=>window.__opened.length)).toBe(1);
 const url=new URL(await page.evaluate(()=>window.__opened[0]));
 expect(url.origin+url.pathname).toBe('https://outlook.live.com/mail/0/deeplink/compose');
 expect(url.searchParams.get('subject')).toMatch(/^Votre devis /);
 expect(url.searchParams.get('body').length).toBeGreaterThan(20);
 expect(page.url()).toContain('admin/devis.html');
});

test('Quote editor: WhatsApp and e-mail each take their own part of « e-mail · téléphone »',async({page})=>{
 await syntheticOwner(page);
 await page.addInitScript(()=>{window.__opened=[];window.open=u=>{window.__opened.push(u);return {opener:1};};});
 await page.goto('admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#b-wa')).toBeEnabled();
 await page.locator('#c-contact').fill('name.75@example.com · +33 6 12 34 56 78');
 await page.locator('#b-wa').click();await page.locator('#b-mail').click();
 const [wa,mail]=(await page.evaluate(()=>window.__opened)).map(u=>new URL(u));
 expect(wa.origin+wa.pathname).toBe('https://wa.me/33612345678');
 expect(mail.searchParams.get('to')).toBe('name.75@example.com');
});

test('Cancel buttons close what they opened, without saving (withdraw, paste a request, external invoice, quick note)',async({page})=>{
 await syntheticOwner(page);
 const errors=[],writes=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.method()!=='GET')writes.push(r.url());});
 page.on('dialog',d=>d.dismiss());
 // 1. Withdraw / reject a proposal: behind its own toggle; Cancel empties the reason and closes it.
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&draftFixture=1#billing/c-changes',{waitUntil:'domcontentloaded'});
 const box=page.locator('#dzoft-owner-changes details.dzoft-change-reject-box').first();
 await expect(box).not.toHaveAttribute('open','');
 await expect(box.locator('input[name=reason]')).toBeHidden();
 await box.locator('summary').click();
 await box.locator('input[name=reason]').fill('Remplacée par une autre');
 await expect(box.locator('button[type=submit]')).toHaveText(/Retirer la proposition|Withdraw the proposal/);
 await expect(box.locator('[data-form-cancel]')).toHaveText(/Fermer sans rien changer|Close without changing anything/);
 await box.locator('[data-form-cancel]').click();
 await expect(box).not.toHaveAttribute('open','');
 await box.locator('summary').click();
 await expect(box.locator('input[name=reason]')).toHaveValue('');
 // 2. External invoice form: Cancel hides it.
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211#billing',{waitUntil:'domcontentloaded'});
 const add=page.locator('#iv-add');
 if(await add.isVisible()){
  await add.click();await expect(page.locator('#iv-external-form')).toBeVisible();
  await page.locator('#iv-external-cancel').click();await expect(page.locator('#iv-external-form')).toBeHidden();
 }
 // 3. Journal quick note: Cancel forgets the typed text.
 await page.locator('[data-project-tab="work"]').click();
 await page.locator('details > summary').filter({hasText:'Journal privé du projet'}).first().click();
 await page.locator('#jr-quick-text').fill('Note à oublier');
 await page.locator('#jr-quick-cancel').click();
 await expect(page.locator('#jr-quick-text')).toHaveValue('');
 // 4. Dashboard « Coller une demande »: the window opens, Cancel closes it.
 await page.goto('admin/#/demandes',{waitUntil:'domcontentloaded'});
 await page.locator('#b-paste').click();
 await expect(page.locator('#m-paste-request')).toBeVisible();
 await page.locator('#mp-text').fill('Bonjour, je voudrais un site');
 await page.locator('#mp-close').click();
 await expect(page.locator('#m-paste-request')).toBeHidden();
 expect(writes).toEqual([]);
 expect(errors).toEqual([]);
});

test('Withdrawn proposals are archived: kept under a closed « Archives » section, live ones stay on top',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&archiveFixture=1#billing/c-changes',{waitUntil:'domcontentloaded'});
 const root=page.locator('#dzoft-owner-changes');
 const live=root.locator('[data-change-card="44444444-4444-4444-8444-444444444444"]');
 await expect(live).toBeVisible();
 const archive=root.locator('details.dzoft-change-archive');
 await expect(archive).toHaveCount(1);
 await expect(archive).not.toHaveAttribute('open','');
 await expect(archive.locator(':scope > summary')).toContainText(/Archives \(1\)|Archive \(1\)/);
 const old=archive.locator('[data-change-card="55555555-5555-4555-8555-555555555555"]');
 await expect(old).toBeHidden();
 await expect(live.locator('xpath=ancestor::details[contains(@class,"dzoft-change-archive")]')).toHaveCount(0);
 await archive.locator(':scope > summary').click();
 await expect(old).toBeVisible();
 await expect(old).toContainText('D-SYNTHETIC-001-C1');
 expect(errors).toEqual([]);
});

test('Payments tab: a reminder shortcut at the top presses the unpaid invoice’s own reminder button',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 // Unpaid final invoice: the shortcut names it and its open amount, above the list of invoices.
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1&invoiceFixture=1#billing',{waitUntil:'domcontentloaded'});
 const top=page.locator('#iv-remind-top');
 await expect(top).toBeVisible();
 await expect(top).toContainText('Relancer le paiement');
 await expect(top).toContainText('F-2026-0003');
 await expect(top).toContainText('700');
 const original=page.locator('#invs [data-a="payment-reminder"]');
 await expect(original).toHaveCount(1);
 const above=await page.evaluate(()=>document.getElementById('iv-remind-top').getBoundingClientRect().top<document.getElementById('invs').getBoundingClientRect().top);
 expect(above).toBe(true);
 // Same button, same checks: the shortcut only clicks it.
 await page.evaluate(()=>{window.__reminderClicks=0;document.querySelector('#invs [data-a="payment-reminder"]').addEventListener('click',()=>{window.__reminderClicks++;});});
 await page.locator('#iv-remind-top-btn').click();
 expect(await page.evaluate(()=>window.__reminderClicks)).toBe(1);
 // Nothing to chase: no shortcut.
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1#billing',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#c-inv')).toBeVisible();
 await expect(page.locator('#iv-remind-top')).toBeHidden();
 expect(errors).toEqual([]);
});

test('Work tab: one list of follow-ups with filters; a line only opens the place where it is handled',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1#work',{waitUntil:'domcontentloaded'});
 const list=page.locator('#pf-follow');
 await expect(list.locator('.pf-row').first()).toBeVisible();
 // Steps and the two extras of the sample (one signed, one draft) are in the same list.
 await expect(list).toContainText('Synthetic signed extra');
 await expect(list).toContainText('Signé, à réaliser');
 await expect(list).toContainText('Brouillon à relire et à envoyer');
 // Private tasks are in the list too (the sample has one in progress).
 await expect(list).toContainText('Synthetic interface review');
 const all=await list.locator('.pf-row').count();
 await expect(list.locator('[data-pf-filter="all"]')).toContainText(String(all));
 // Give the steps real states, as the page does when the owner edits them in place.
 await page.evaluate(()=>{window.DzoftProjectData.Q.steps=[{t:'Maquettes',done:true,d:'2026-12-01'},{t:'Version de test',ask:true},{t:'Publication'}];window.DzoftProjectFollow.render();});
 await list.locator('[data-pf-filter="client"]').click();
 await expect(list.locator('.pf-row')).toHaveCount(1);
 await expect(list.locator('.pf-row')).toContainText('Version de test');
 await expect(list.locator('.pf-row')).toContainText('Validation');
 await list.locator('[data-pf-filter="done"]').click();
 await expect(list.locator('.pf-row')).toHaveText(/Maquettes/);
 // A draft extra opens in Paiements, where prices, sending and signature live. The list itself writes nothing.
 await list.locator('[data-pf-filter="todo"]').click();
 await list.locator('.pf-row',{hasText:'Synthetic pending proposal'}).click();
 await list.locator('[data-pf-open]').click();
 await expect(page.locator('.project-focus-tab[aria-selected="true"]')).toHaveText('Paiements');
 // « Ajouter un suivi » only offers the three existing forms and can be cancelled.
 await page.locator('[data-project-tab="work"]').click();
 await list.locator('[data-pf-add]').first().click();
 await expect(list.locator('[data-pf-new]')).toHaveCount(3);
 await list.locator('.pf-add [data-pf-add]').click();
 await expect(list.locator('[data-pf-new]')).toHaveCount(0);
 const calls=await page.evaluate(()=>window.__syntheticCalls);
 expect(calls.filter(c=>/^(update|insert|remove):|save_project_work_item|owner_create_change|owner_price_change|publish_project_updates/.test(c))).toEqual([]);
 // Choosing « a step the client can see » adds the step with the page's own button and opens the folded editor on it.
 await list.locator('[data-pf-add]').first().click();
 await list.locator('[data-pf-new="step"]').click();
 await expect(page.locator('#steps .st input.t').last()).toBeVisible();
 await expect(page.locator('#steps .st input.t').last()).toBeFocused();
 expect(errors).toEqual([]);
});

test('Messages tab: « Informations à inclure » prepares a draft in the reply box and sends nothing',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.accept());
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1&invoiceFixture=1#messages',{waitUntil:'domcontentloaded'});
 const box=page.locator('#md-box');
 await expect(box).toContainText('Informations à inclure');
 // The unpaid final invoice of the sample is offered; the draft extra (not sent to the client) is not.
 await expect(box.locator('.md-item')).toContainText(['F-2026-0003']);
 await expect(box).not.toContainText('Synthetic pending proposal');
 await box.locator('.md-item input').first().check();
 await box.locator('[data-md-prepare]').click();
 const text=await page.locator('#reply').inputValue();
 expect(text).toContain('La facture F-2026-0003');
 expect(text).toContain('est à régler');
 expect(text).toContain('Roland · DZOFT');
 // Preparing a draft writes in the box only: no message, no e-mail.
 const calls=await page.evaluate(()=>window.__syntheticCalls);
 expect(calls.filter(c=>/insert:messages|process-notification-outbox|payment-reminder/.test(c))).toEqual([]);
 await box.locator('[data-md-clear]').click();
 await expect(page.locator('#reply')).toHaveValue('');
 expect(errors).toEqual([]);
});

test('Payment reminder opens: unchanged invoices are not sent back to the server before it',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 await page.goto('admin/suivi.html?q='+q+'&summaryFixture=1&invoiceFixture=1&saveFixture=1#billing',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#iv-remind-top')).toBeVisible();
 await page.evaluate(()=>{window.__opens=[];window.DzoftReminder.open=(quote,invoice)=>{window.__opens.push(invoice);};});
 await page.locator('#iv-remind-top-btn').click();
 // The save before the reminder succeeds because the untouched invoices are left out, and the reminder opens for the unpaid invoice.
 await expect.poll(()=>page.evaluate(()=>window.__opens)).toEqual(['unpaid-final']);
 const keys=await page.evaluate(()=>window.__savedKeys);
 expect(keys.length).toBeGreaterThan(0);
 for(const k of keys)expect(k).not.toContain('invoices');
 await expect(page.locator('#sync')).toHaveText('enregistré ✓');
 expect(errors).toEqual([]);
});

test('Messages: list and conversation in the page, no pop-up; a typed reply survives a refresh; one pane at a time on a phone',async({page},testInfo)=>{
 await syntheticOwner(page);
 await page.goto('admin/index.html?messagesFixture=1#/messages',{waitUntil:'domcontentloaded'});
 const cards=page.locator('#inbox .v4-message-card');
 await expect(cards).toHaveCount(2);
 await expect(page.locator('#msgs-thread')).toContainText(/Sélectionnez une conversation|Select a conversation/);
 await cards.first().click();
 await expect(page).toHaveURL(/#\/messages\/fictional-client$/);
 await expect(page.locator('#mt-list .bub')).toHaveCount(1);
 await expect(page.locator('#mt-list .bub span').first()).toHaveText('Synthetic question\nsecond line');
 await expect(page.locator('.modal:not([hidden])')).toHaveCount(0);
 const phone=testInfo.project.name.includes('mobile');
 if(phone){await expect(page.locator('.msgs-list')).toBeHidden();await expect(page.locator('.msgs-back')).toBeVisible();}
 else{await expect(page.locator('.msgs-list')).toBeVisible();await expect(cards.first()).toHaveAttribute('aria-current','true');}
 // opening the conversation marks its message read: the counter of the menu follows
 await expect.poll(()=>page.evaluate(()=>window.DzoftMenuCounts.messages)).toBe(0);
 // a new client message arrives while a reply is being typed
 await page.fill('#mt-reply','Ma réponse\nsur deux lignes');
 await page.evaluate(()=>{window.__msgs.push({id:'m9',client_id:'fictional-client',quote_id:null,author:'client',body:'New synthetic message',created_at:new Date().toISOString(),read_at:null});window.dispatchEvent(new Event('focus'));});
 await expect(page.locator('#mt-list .bub')).toHaveCount(2);
 await expect(page.locator('#mt-reply')).toHaveValue('Ma réponse\nsur deux lignes');
 await page.click('#mt-send');
 await expect(page.locator('#mt-list .bub')).toHaveCount(3);
 await expect(page.locator('#mt-reply')).toHaveValue('');
 expect(await page.evaluate(()=>window.__msgs.at(-1))).toMatchObject({author:'moi',body:'Ma réponse\nsur deux lignes',client_id:'fictional-client'});
 expect(await page.evaluate(()=>window.__syntheticCalls.filter(c=>c==='insert:messages').length)).toBe(1);
 if(phone){await page.click('.msgs-back');await expect(page.locator('.msgs-list')).toBeVisible();await expect(page.locator('.msgs-thread')).toBeHidden();}
 else{await page.fill('#msgs-search','invoices');await expect(cards).toHaveCount(1);await expect(cards.first()).toContainText('Second Synthetic Customer');}
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test('Messages screen: a reply that names a feature marks it « client informed » on that project, planned ones never',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/index.html?messagesFixture=1&featureFixture=1#/messages/fictional-client',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#mt-list .bub')).toHaveCount(1);
 // A reply that names no feature saves nothing on the project.
 await page.fill('#mt-reply','Merci, je regarde.');
 await page.click('#mt-send');
 await expect(page.locator('#mt-list .bub')).toHaveCount(2);
 await page.waitForTimeout(300);
 expect(await page.evaluate(()=>window.__fpSaves||[])).toEqual([]);
 // A reply written like the summary marks the named feature, with its current status.
 await page.fill('#mt-reply','Bonjour,\n• Connexion : construite\n• Profil : prévu');
 await page.click('#mt-send');
 await expect.poll(()=>page.evaluate(()=>(window.__fpSaves||[]).length)).toBe(1);
 const saved=await page.evaluate(()=>window.__fpSaves[0].items);
 expect(saved[0].told).toEqual({s:'built',d:new Date().toLocaleDateString('sv-SE')});
 expect(saved[1].told).toBeUndefined();
 expect(await page.evaluate(()=>window.__syntheticCalls.filter(c=>c==='insert:messages').length)).toBe(2);
});

test('Project GitHub address: saved on the project only, cleaned up, and its days appear in the project timeline',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const day=new Date().toISOString().slice(0,10);
 await page.route('https://api.github.com/**',route=>route.fulfill({contentType:'application/json',body:JSON.stringify([
  {sha:'a'.repeat(40),commit:{committer:{date:day+'T10:00:00Z'},message:'Fix mobile layout\n\nprivate body'}},
  {sha:'b'.repeat(40),commit:{committer:{date:day+'T11:00:00Z'},message:'Admin portal tweak'}}])}));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="work"]').click();
 await page.locator('details > summary').filter({hasText:'Journal privé du projet'}).first().click();
 const box=page.locator('#gh-repo');
 await expect(box).toHaveValue('example-owner/example-repo');
 // A wrong address is refused before anything is saved.
 await box.fill('not a repository');
 await page.locator('#gh-repo-save').click();
 expect(await page.evaluate(()=>window.__repoSaves||[])).toEqual([]);
 // A full github.com address is cut down to « owner/name ».
 await box.fill('https://github.com/other-owner/other-repo.git');
 await box.press('Enter');
 await expect.poll(()=>page.evaluate(()=>window.__repoSaves||[])).toEqual(['other-owner/other-repo']);
 await expect(box).toHaveValue('other-owner/other-repo');
 await expect(page.locator('#jr-github-slot')).toContainText('GITHUB · other-owner/other-repo');
 // The « Fil du projet » shows the day as a count and fixed themes, never a commit text.
 const feed=page.locator('.pa-list');
 await expect(feed).toContainText(/2 modifications/);
 await expect(feed).not.toContainText(/Fix mobile layout|private body|Admin portal tweak/);
 expect(errors).toEqual([]);
});

test('Progress by feature: from the signed quote, approval only after confirmation, summary drafted in Messages and nothing sent',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="work"]').click();
 const card=page.locator('#fp-card');
 await expect(card).toContainText('Avancement par fonction');
 // The two lines of the signed quote, not saved yet.
 await expect(card.locator('.fp-row')).toHaveCount(2);
 await expect(card).toContainText('Liste reprise des lignes du devis signé');
 expect(await page.evaluate(()=>window.__fpSaves||[])).toEqual([]);
 // A status change saves the whole list, privately.
 await card.locator('select[data-fp-status="f2"]').selectOption('built');
 await expect.poll(()=>page.evaluate(()=>(window.__fpSaves||[]).length)).toBe(1);
 let saved=await page.evaluate(()=>window.__fpSaves[0]);
 expect(saved.items.map(x=>[x.t,x.s])).toEqual([['Application web installable','planned'],['Comptes utilisateurs','built']]);
 // « Validé par le client » needs a confirmation: refused, nothing changes.
 page.once('dialog',d=>d.dismiss());
 await card.locator('select[data-fp-status="f2"]').selectOption('validated');
 await expect(card.locator('select[data-fp-status="f2"]')).toHaveValue('built');
 expect(await page.evaluate(()=>window.__fpSaves.length)).toBe(1);
 page.once('dialog',d=>d.accept());
 await card.locator('select[data-fp-status="f2"]').selectOption('validated');
 await expect.poll(()=>page.evaluate(()=>window.__fpSaves.length)).toBe(2);
 await expect(card).toContainText('1 / 2 validées');
 // Adding a feature.
 await card.locator('#fp-new').fill('Paiement en ligne');
 await card.locator('#fp-new').press('Enter');
 await expect(card.locator('.fp-row')).toHaveCount(3);
 // The timeline shows the changes.
 await expect(page.locator('#pa-feed')).toContainText('Comptes utilisateurs → Validé par le client');
 // Summary: opens Messages with the features ticked; the draft is written, nothing is sent.
 await card.locator('[data-fp-summary]').click();
 await expect(page.locator('#md-box')).toBeVisible();
 await expect(page.locator('#md-box input[data-md="feat-f2"]')).toBeChecked();
 await page.locator('#md-box [data-md-prepare]').click();
 const text=await page.locator('#reply').inputValue();
 expect(text).toContain('Voici où en est votre projet :');
 expect(text).toContain('• Comptes utilisateurs : validé par vous, merci.');
 expect(text).not.toContain('Application web installable'); // « Prévu » is not announced
 const calls=await page.evaluate(()=>window.__syntheticCalls);
 expect(calls.filter(c=>/insert:messages|process-notification-outbox|payment-reminder|publish_project|notify|send/.test(c))).toEqual([]);
 expect(errors).toEqual([]);
});

test('Progress by feature: with the admin in English, the client summary stays in the client’s language',async({page})=>{
 await syntheticOwner(page);
 await page.addInitScript(()=>{try{localStorage.setItem('dzoft-ui-locale','en');}catch(_){}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="work"]').click();
 const card=page.locator('#fp-card');
 await expect(card).toContainText('Progress by feature');
 await card.locator('select[data-fp-status="f1"]').selectOption('tested');
 await expect.poll(()=>page.evaluate(()=>(window.__fpSaves||[]).length)).toBe(1);
 await card.locator('[data-fp-summary]').click();
 await page.locator('#md-box [data-md-prepare]').click();
 const text=await page.locator('#reply').inputValue();
 expect(text).toContain('Voici où en est votre projet :');
 expect(text).toContain('• Application web installable : réalisé et vérifié de notre côté.');
 expect(errors).toEqual([]);
});

test('Page translator keeps line breaks of any text it does not translate, in French and in English',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/index.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.documentElement.lang==='fr');
 const check=async()=>page.evaluate(async()=>{
  const box=document.createElement('div');box.style.whiteSpace='pre-wrap';box.id='tt-box';
  box.textContent='Bonjour Camille,\n\nLa facture   F-2026-0003 reste à régler.\nBien cordialement,';
  const known=document.createElement('span');known.id='tt-known';known.textContent='Enregistrer un encaissement vérifié';
  const editable=document.createElement('div');editable.contentEditable='true';editable.id='tt-edit';editable.textContent='Enregistrer un encaissement vérifié';
  document.body.append(box,known,editable);
  await new Promise(r=>setTimeout(r,50));
  const out={box:box.textContent,known:known.textContent,edit:editable.textContent};
  box.remove();known.remove();editable.remove();return out;
 });
 let r=await check();
 expect(r.box).toBe('Bonjour Camille,\n\nLa facture   F-2026-0003 reste à régler.\nBien cordialement,');
 await page.evaluate(()=>{const b=document.querySelector('[data-dzoft-lang="en"]');if(b)b.click();else{localStorage.setItem('dzoft-ui-locale','en');}});
 if(!(await page.evaluate(()=>document.documentElement.lang==='en'))){await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.documentElement.lang==='en');}
 r=await check();
 expect(r.box).toBe('Bonjour Camille,\n\nLa facture   F-2026-0003 reste à régler.\nBien cordialement,');
 expect(r.known).toBe('Record verified payment'); // the dictionary still works
 expect(r.edit).toBe('Enregistrer un encaissement vérifié'); // typed text is never rewritten
 expect(errors).toEqual([]);
});

test('Install the app from Paramètres: the browser offer is never cancelled, the button opens it, otherwise the menu steps are shown',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await page.locator('#settings-install>summary').click();
 const box=page.locator('#install-app');
 await expect(box).toBeVisible();
 await expect(box.locator('[data-install]')).toHaveCount(0);
 await expect(box).toContainText(/Dans (Chrome|Safari|Samsung Internet)/);
 const offer=(outcome)=>page.evaluate((o)=>{
  const e=new Event('beforeinstallprompt',{cancelable:true});
  e.prompt=async()=>{window.__asked=(window.__asked||0)+1;};e.userChoice=Promise.resolve({outcome:o});
  window.dispatchEvent(e);return e.defaultPrevented;
 },outcome);
 expect(await offer('dismissed')).toBe(false);
 await box.locator('[data-install]').click();
 expect(await page.evaluate(()=>window.__asked)).toBe(1);
 await expect(box.locator('[data-install]')).toHaveCount(0);
 await expect(box).toContainText(/Dans (Chrome|Safari|Samsung Internet)/); // refused: still a way to install
 await offer('accepted');
 await box.locator('[data-install]').click();
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
 await expect(box).toContainText('App installée');
 await page.evaluate(()=>{document.documentElement.lang='en';});
 await expect(page.locator('#settings-install')).toContainText('Install the app');
 await expect(box).toContainText('App installed');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('Notifications in Paramètres: turn on asks permission first, registers this device, test and turn off, nothing secret in the page',async({page})=>{
 await syntheticOwner(page);
 await page.addInitScript(()=>{
  // Stand-in for the browser push service (not reachable in the test browser).
  let sub=null;
  const fake={endpoint:'https://push.example.invalid/device-1',toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'BPfakeKeyForTestsOnly1234567890abcdefghijklmnopqrstu',auth:'fakeAuth123456'}};},unsubscribe:async()=>{sub=null;return true;}};
  const pm={getSubscription:async()=>sub,subscribe:async(o)=>{window.__subscribeOptions={userVisibleOnly:o.userVisibleOnly,keyLength:o.applicationServerKey.length};sub=fake;return fake;}};
  window.PushManager=window.PushManager||function(){};
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register:async()=>({}),getRegistration:async()=>({pushManager:pm}),ready:Promise.resolve({pushManager:pm})}});
  window.__permissionAsked=0;
  window.Notification=function(){};window.Notification.permission='default';
  window.Notification.requestPermission=async()=>{window.__permissionAsked++;window.Notification.permission='granted';return 'granted';};
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/parametres',{waitUntil:'domcontentloaded'});
 await page.locator('#settings-push>summary').click();
 const box=page.locator('#owner-push');
 await expect(box).toContainText('Désactivées sur cet appareil.');
 await expect(box).toContainText('jamais le texte d’un message ni un montant');
 await box.locator('[data-push-on]').click();
 await expect(box).toContainText('Activées sur cet appareil');
 expect(await page.evaluate(()=>window.__permissionAsked)).toBe(1);
 expect(await page.evaluate(()=>window.__subscribeOptions)).toEqual({userVisibleOnly:true,keyLength:65});
 const calls=await page.evaluate(()=>(window.__fnCalls||[]).filter(c=>c.name==='owner-push').map(c=>c.body.action));
 expect(calls).toEqual(['key','subscribe']);
 const sent=await page.evaluate(()=>window.__fnCalls.find(c=>c.body.action==='subscribe').body);
 expect(sent.subscription.endpoint).toBe('https://push.example.invalid/device-1');
 await box.locator('[data-push-test]').click();
 await expect(box).toContainText('Test envoyé');
 await box.locator('[data-push-off]').click();
 await expect(box).toContainText('Désactivées sur cet appareil.');
 expect(await page.evaluate(()=>window.__fnCalls.filter(c=>c.name==='owner-push').map(c=>c.body.action))).toEqual(['key','subscribe','test','unsubscribe']);
 expect(await page.content()).not.toMatch(/private_key|privateKey/);
 expect(errors).toEqual([]);
});

test('Payment reminders are tracked: last reminder under the invoice, in the timeline, and « À faire » waits 7 days',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const q='0f1e2d3c-4b5a-4697-8877-665544332211';
 // Never chased: listed with « jamais relancée ».
 await page.goto('admin/index.html?invoiceFixture=1',{waitUntil:'domcontentloaded'});
 await expect(page.locator('body')).toContainText('F-2026-0003');
 await expect(page.locator('body')).toContainText('jamais relancée');
 // Chased 2 days ago: waiting on the client, not in « À faire ».
 await page.goto('admin/index.html?invoiceFixture=1&remindedDays=2',{waitUntil:'domcontentloaded'});
 await page.waitForTimeout(600);
 await expect(page.locator('body')).not.toContainText(/Paiement à vérifier · [^·]*· Synthetic/);
 // Chased 9 days ago: back in « À faire ».
 await page.goto('admin/index.html?invoiceFixture=1&remindedDays=9',{waitUntil:'domcontentloaded'});
 await expect(page.locator('body')).toContainText('dernière relance il y a 9 jours');
 // Project page: the line under the invoice and the timeline.
 await page.goto('admin/suivi.html?q='+q+'&invoiceFixture=1&remindedDays=2#billing',{waitUntil:'domcontentloaded'});
 const inv=page.locator('.invoice-record',{hasText:'F-2026-0003'});
 await expect(inv.locator('.invoice-record-reminder')).toContainText('Dernière relance : par e-mail le');
 await expect(inv.locator('.invoice-record-reminder')).toContainText('prochaine relance proposée le');
 await expect(page.locator('.invoice-record',{hasText:'F-2026-0001'}).locator('.invoice-record-reminder')).toHaveCount(0); // paid
 await page.locator('[data-project-tab="work"]').click();
 await expect(page.locator('#pa-feed')).toContainText('Relance de paiement envoyée par e-mail · F-2026-0003');
 expect(errors).toEqual([]);
});

test('Progress by feature: ask the client to approve, and « client informed » after a message that mentions the feature',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1&messagesFixture=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-project-tab="work"]').click();
 const card=page.locator('#fp-card');
 // « Testé »: the ask button appears; asking needs a confirmation.
 await card.locator('select[data-fp-status="f2"]').selectOption('tested');
 await expect.poll(()=>page.evaluate(()=>(window.__fpSaves||[]).length)).toBe(1);
 await expect(card.locator('[data-fp="f2"]')).toContainText('Statut actuel pas encore annoncé au client');
 page.once('dialog',d=>d.dismiss());
 await card.locator('[data-fp-ask="f2"]').click();
 expect(await page.evaluate(()=>window.__fpSaves.length)).toBe(1);
 page.once('dialog',d=>d.accept());
 await card.locator('[data-fp-ask="f2"]').click();
 await expect.poll(()=>page.evaluate(()=>window.__fpSaves.length)).toBe(2);
 const asked=await page.evaluate(()=>window.__fpSaves[1].items.find(x=>x.id==='f2'));
 expect(asked.askAt).toMatch(/^\d{4}-\d\d-\d\dT/);
 await expect(card.locator('[data-fp="f2"]')).toContainText('(demande de validation) · en attente du client');
 await expect(card.locator('[data-fp-ask="f2"]')).toContainText('Redemander');
 // Back to « En cours » before approval: the request is withdrawn.
 await card.locator('select[data-fp-status="f1"]').selectOption('working');
 await expect.poll(()=>page.evaluate(()=>window.__fpSaves.length)).toBe(3);
 // A summary sent from Messages marks the feature as « client informed ».
 await card.locator('[data-fp-summary]').click();
 await page.locator('#md-box input[data-md="feat-f1"]').check();
 await page.locator('#md-box [data-md-prepare]').click();
 await page.locator('#b-reply').click();
 await expect.poll(()=>page.evaluate(()=>window.__fpSaves.length)).toBe(4);
 const told=await page.evaluate(()=>window.__fpSaves[3].items.find(x=>x.id==='f1').told);
 expect(told.s).toBe('working');
 await page.locator('[data-project-tab="work"]').click();
 await expect(card.locator('[data-fp="f1"]')).toContainText('Client informé le');
 await expect(card.locator('[data-fp="f1"]')).toContainText('(message)');
 expect(errors).toEqual([]);
});

test('« Envoyer le formulaire de projet »: link pre-fills the quote page, WhatsApp or Hotmail, nothing saved',async({page,context},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{window.__opened=[];window.open=function(u){window.__opened.push(String(u));return {opener:1};};});
 const before=await page.evaluate(()=>(window.__syntheticCalls||[]).length);
 await page.locator('#sd-project-form').click();
 const d=page.locator('#pf-dialog');await expect(d).toBeVisible();
 await d.locator('[data-pf="prenom"]').fill('Marc Dupont');
 await d.locator('[data-pf="type"]').selectOption('vitrine');
 await d.locator('[data-pf="email"]').fill('marc@exemple.fr');
 await d.locator('[data-pf="tel"]').fill('06 12 34 56 78');
 const text=await d.locator('[data-pf="text"]').inputValue();
 expect(text).toContain('Bonjour Marc,');
 expect(text).toContain('https://dzoft.com/devis.html#prenom=Marc&type=vitrine&email=marc@exemple.fr&tel=0612345678');
 if(testInfo.project.name.includes('mobile')){
  const widths=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));
  expect(widths.scroll).toBeLessThanOrEqual(widths.viewport+4);
 }
 await d.locator('[data-pf-go="wa"]').click();
 await d.locator('[data-pf-go="mail"]').click();
 const opened=await page.evaluate(()=>window.__opened);
 expect(opened[0]).toMatch(/^https:\/\/wa\.me\/33612345678\?text=Bonjour%20Marc/);
 expect(opened[1]).toMatch(/^https:\/\/outlook\.live\.com\/mail\/0\/deeplink\/compose\?to=marc%40exemple\.fr&subject=Votre%20projet/);
 // English: the English page, the English message.
 await d.locator('[data-pf="lang"]').selectOption('en');
 expect(await d.locator('[data-pf="text"]').inputValue()).toContain('Hello Marc,');
 expect(await d.locator('[data-pf="text"]').inputValue()).toContain('dzoft.com/en/quote.html#prenom=Marc');
 // A wrong number is refused, nothing opens.
 await d.locator('[data-pf="tel"]').fill('12');
 await d.locator('[data-pf-go="wa"]').click();
 await expect(d.locator('[data-pf-out]')).toContainText('Vérifiez le numéro');
 expect((await page.evaluate(()=>window.__opened)).length).toBe(2);
 await d.locator('button[value="cancel"]').click();
 await expect(d).toBeHidden();
 expect(await page.evaluate(()=>(window.__syntheticCalls||[]).length)).toBe(before);
 // The link fills the quote page, and the visitor can still change everything.
 await page.goto('devis.html#prenom=Marc&type=vitrine&email=marc@exemple.fr&tel=0612345678',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#projet')).toHaveValue('Site vitrine');
 await expect(page.locator('.kind[data-kind="Site vitrine"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#prenom')).toHaveValue('Marc');
 await expect(page.locator('#contact')).toHaveValue('marc@exemple.fr');
 await expect(page.locator('#phone')).toHaveValue('0612345678');
 await page.goto('en/quote.html#prenom=%3Cb%3EX&type=nope&email=bad',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#projet')).toHaveValue('');
 await expect(page.locator('#prenom')).toHaveValue('<b>X');
 await expect(page.locator('#contact')).toHaveValue('');
 expect(errors).toEqual([]);
});

test('yourloyalty: a short card on the dashboard, the whole console on its own page, both languages',async({page},testInfo)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const mobile=testInfo.project.name.includes('mobile');
 const fits=async()=>{const w=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));expect(w.scroll).toBeLessThanOrEqual(w.viewport+4);};
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 // The card: six figures, how many things to look at, one way in. No table, no action.
 const card=page.locator('#sd-yourloyalty');await expect(card).toBeVisible();
 await expect(card.locator('.yl-tile')).toHaveCount(6);
 await expect(card.locator('.yl-tile').first()).toContainText('3');
 await expect(card.locator('.yl-tile').nth(3)).toContainText(/29\s€/);
 await expect(card.locator('.yl-look')).toHaveText('1 chose à regarder.');
 await expect(card.locator('[data-yl]')).toHaveCount(0);
 await expect(card.locator('a.yl-tile-go[data-yl-goto]')).toHaveCount(6);
 await expect(page.locator('#v-loyalty')).toBeHidden();
 await card.locator('a.btn.main[href="#/yourloyalty"]').click();
 // The console page: the dashboard is hidden and the Fidélité entry (added Phase 1) is the current one.
 const p=page.locator('#yl-console');await expect(p).toBeVisible();
 await expect(page.locator('#v-dash')).toBeHidden();
 await expect(page.locator('#app .side a.dzoft-v6-link[data-route]')).toHaveCount(10); // flat navigation: 10 incl. Assistant
 await expect(page.locator('#app .side a[data-route="yourloyalty"]')).toHaveAttribute('aria-current','page');
 await expect(p.locator('.yl-tile')).toHaveCount(6);
 await expect(p.locator('.yl-head')).toContainText('1 chose à regarder.');
 // Every figure card is clickable (29 Dec 2026): On trial filters the list and lands on it; Shops resets.
 await expect(p.locator('button.yl-tile-go')).toHaveCount(6);
 await p.locator('button.yl-tile-go[data-id="trial"]').click();
 await expect(p.locator('#yl-rows>tr')).toHaveCount(1);await expect(p.locator('#yl-rows')).toContainText('Salon Inventé');
 await expect(p.locator('[data-yl="filter"][data-id="trial"]')).toHaveAttribute('aria-pressed','true');
 await expect(p.locator('#yl-shops-title')).toBeFocused();
 await p.locator('button.yl-tile-go[data-id="subscribed"]').first().focus();
 await page.keyboard.press('Enter');
 await expect(p.locator('#yl-rows>tr')).toHaveCount(1);await expect(p.locator('#yl-rows')).toContainText('Barbier');
 await p.locator('button.yl-tile-go[data-id="all"]').first().click();
 await expect(p.locator('#yl-rows>tr')).toHaveCount(3);
 // To look at: the invented shop with one client and no visit is not listed (no visit date); the trial far away is not either.
 await expect(p.locator('.yl-watch li')).toHaveCount(1);
 await expect(p.locator('.yl-watch li')).toContainText('Aucun passage depuis');
 await expect(p.locator('.yl-watch a.yl-mail')).toHaveAttribute('href','mailto:gerant@exemple.fr');
 await expect(p.locator('.yl-chart li')).toHaveCount(8);
 const rows=p.locator('#yl-rows>tr');await expect(rows).toHaveCount(3);
 // A shop's name is text, never markup.
 await expect(rows.first().locator('b')).toHaveText('Barbier <b>Fictif</b>');
 await expect(rows.first()).toContainText('Abonné, prochaine échéance le 1 janv. 2027');
 await expect(rows.first()).toContainText(/29\s€ par mois/);
 await expect(rows.first()).toContainText('gerant@exemple.fr');
 await expect(rows.first()).toContainText('Offres acceptées : 12 · offres ce mois-ci : 2');
 await expect(rows.first()).toContainText('20 nov. 2026');
 await expect(rows.nth(1)).toContainText('Essai jusqu’au');
 await expect(rows.nth(2)).toContainText('Suspendu');
 await expect(rows.nth(2)).not.toContainText('Invalid Date');
 await expect(p.locator('.yl-note')).toHaveText('1 commerce suspendu.');
 if(mobile)await fits();
 // The yourloyalty link opens in the same tab (Roland's request): one clear, prominent link, first in the panel header.
 const dashLink=p.locator('.yl-head a[href="https://fidelite.dzoft.com/dashboard"]');
 await expect(dashLink).toHaveCount(1);
 await expect(dashLink).toHaveText('Ouvrir le dashboard YourLoyalty ↗');
 await expect(dashLink).toHaveClass(/btn main/);
 await expect(p.locator('.yl-actions > *').first()).toHaveText('Ouvrir le dashboard YourLoyalty ↗');
 await expect(dashLink).not.toHaveAttribute('target','_blank');
 const calls=k=>page.evaluate(k=>(window.__fnCalls||[]).filter(c=>c.name==='yourloyalty-summary'&&(c.body.action||'summary')===k).length,k);
 expect(await calls('summary')).toBe(1);
 // Filter and search work in the page: nothing more is asked of the server, and the search box keeps the cursor.
 await p.locator('[data-yl="filter"][data-id="trial"]').click();
 await expect(rows).toHaveCount(1);await expect(rows.first()).toContainText('Salon Inventé');
 await expect(p.locator('[data-yl="filter"][data-id="trial"]')).toHaveAttribute('aria-pressed','true');
 await expect(p.locator('[data-yl="filter"][data-id="trial"]')).toBeFocused();
 await p.locator('[data-yl="filter"][data-id="all"]').click();
 await p.locator('#yl-search').pressSequentially('paris');
 await expect(p.locator('#yl-search')).toBeFocused();
 await expect(rows).toHaveCount(1);await expect(rows.first()).toContainText('Coiffure Exemple');
 await p.locator('#yl-search').fill('zzz');
 await expect(rows.first()).toHaveText('Aucun commerce ne correspond.');
 await p.locator('#yl-search').fill('');
 await expect(rows).toHaveCount(3);
 expect(await calls('summary')).toBe(1);
 // The sign-up link to share: copied or shown, never opened.
 await p.locator('[data-yl="copy"]').click();
 await expect(p.locator('.yl-notice')).toContainText('https://fidelite.dzoft.com/signup');
 // Suspend: opening the form sends nothing; closing it sends nothing; a reason is required.
 await rows.first().locator('[data-yl="suspend"]').click();
 await expect(p.locator('#yl-reason')).toBeFocused();
 await p.locator('[data-yl="close"]').click();
 await expect(p.locator('.yl-form')).toHaveCount(0);
 expect(await calls('suspend')).toBe(0);
 await rows.first().locator('[data-yl="suspend"]').click();
 await p.locator('#yl-reason').fill('Impayé depuis deux mois');
 if(mobile)await fits();
 await p.locator('.yl-form button[type="submit"]').click();
 await expect(p.locator('.yl-notice')).toHaveText('Commerce suspendu.');
 await expect(rows.first()).toContainText('Suspendu');
 await expect(p.locator('.yl-note')).toHaveText('2 commerces suspendus.');
 // A suspended shop no longer counts in the revenue, nor in what to look at.
 await expect(p.locator('.yl-tile').nth(3)).toContainText(/^0\s€/);
 await expect(p.locator('.yl-watch li')).toHaveCount(0);
 expect(await page.evaluate(()=>window.__fnCalls.filter(c=>c.body.action==='suspend').map(c=>c.body))).toEqual([{action:'suspend',shop_id:'11111111-1111-4111-8111-111111111111',reason:'Impayé depuis deux mois'}]);
 await expect(p.locator('.yl-journal li').first()).toContainText('Commerce suspendu (motif : Impayé depuis deux mois) · Barbier <b>Fictif</b>');
 // Restore: refused at the confirmation = nothing sent; accepted = one request, back to its plan.
 page.once('dialog',d=>d.dismiss());
 await rows.first().locator('[data-yl="restore"]').click();
 expect(await calls('restore')).toBe(0);
 page.once('dialog',d=>{expect(d.message()).toContain('Barbier <b>Fictif</b>');d.accept();});
 await rows.first().locator('[data-yl="restore"]').click();
 await expect(p.locator('.yl-notice')).toHaveText('Commerce rétabli.');
 await expect(rows.first()).toContainText('Abonné, prochaine échéance');
 expect(await calls('restore')).toBe(1);
 // Nothing was written to DZOFT's own data.
 expect(await page.evaluate(()=>window.__syntheticCalls.filter(c=>/^(insert|update):/.test(c)).length)).toBe(0);
 // English admin.
 await page.evaluate(()=>{document.documentElement.lang='en';document.dispatchEvent(new Event('dzoft:locale-change'));});
 await expect(p.locator('.yl-tile').first()).toContainText('Shops');
 await expect(p.locator('.yl-tile').nth(3)).toContainText('Monthly revenue');
 await expect(rows.first()).toContainText('Subscribed, next payment on 1 Jan 2027');
 await expect(rows.first().locator('[data-yl="suspend"]')).toHaveText('Suspend…');
 await expect(p.locator('.yl-watch a.yl-mail')).toHaveText('Write to the owner');
 await expect(card.locator('a.btn.main[href="#/yourloyalty"]')).toHaveText('Manage the shops');
 await expect(p.locator('.yl-head a[href="https://fidelite.dzoft.com/dashboard"]')).toHaveText('Open the YourLoyalty dashboard ↗');
 // The breadcrumb goes back to the dashboard.
 await expect(p.locator('.yl-crumb a').first()).toHaveAttribute('href','#/tableau-de-bord');
 await p.locator('.yl-crumb a').click();
 await expect(page.locator('#v-dash')).toBeVisible();await expect(page.locator('#v-loyalty')).toBeHidden();
 // Opened straight at its address, and reloaded: still the console. Revenue not known = a dash, never a figure.
 await page.goto('admin/?ylRevenue=off#/yourloyalty',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#yl-console .yl-tile').nth(3)).toContainText('—');
 await expect(page.locator('#v-dash')).toBeHidden();
 // Not linked yet: a plain sentence, no figure, on the card and on the page.
 await page.goto('admin/?ylFixture=off#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#sd-yourloyalty')).toContainText('n’est pas encore relié à yourloyalty');
 await expect(page.locator('#sd-yourloyalty .yl-tile')).toHaveCount(0);
 await page.goto('admin/?ylFixture=off#/yourloyalty',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#yl-console')).toContainText('n’est pas encore relié à yourloyalty');
 await expect(page.locator('#yl-console table')).toHaveCount(0);
 expect(errors).toEqual([]);
});
test('yourloyalty: one shop’s page, its payments and a longer trial, both languages',async({page},info)=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const mobile=info.project.name.includes('mobile');
 const fits=async()=>{const w=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,viewport:document.documentElement.clientWidth}));expect(w.scroll).toBeLessThanOrEqual(w.viewport+4);};
 const calls=k=>page.evaluate(k=>(window.__fnCalls||[]).filter(c=>c.name==='yourloyalty-summary'&&(c.body.action||'summary')===k).length,k);
 await page.goto('admin/#/yourloyalty',{waitUntil:'domcontentloaded'});
 const p=page.locator('#yl-console');
 // The shop's name opens its page, in the same view; the menu keeps « Tableau de bord » active.
 await p.locator('#yl-rows a.yl-open').first().click();
 await expect(page).toHaveURL(/#\/yourloyalty\/11111111-1111-4111-8111-111111111111$/);
 await expect(page.locator('#v-loyalty')).toBeVisible();
 await expect(p.locator('#yl-title')).toHaveText('Barbier <b>Fictif</b>');
 await expect(p.locator('.yl-crumb')).toContainText('Aujourd’hui › yourloyalty › Barbier <b>Fictif</b>');
 await expect(p.locator('.yl-facts').first()).toContainText('1 rue Inventée, 93140 Bondy');
 await expect(p.locator('.yl-facts').first()).toContainText('10 passages → Une coupe <b>offerte</b>');
 // What the merchant gave when signing up.
 await expect(p.locator('.yl-facts').first()).toContainText('Gérant Inventé');
 await expect(p.locator('.yl-facts').first()).toContainText(/Type de commerce\s*Barbier/);
 await expect(p.locator('.yl-facts').first()).toContainText('732 829 320 00074');
 await expect(p.locator('.yl-facts').nth(2)).toContainText(/Prix par mois\s*29\s€/);
 // Payments received: what was paid, a failed one counts for nothing.
 await expect(p.locator('.yl-pay tbody tr')).toHaveCount(2);
 await expect(p.locator('.yl-total')).toContainText(/^29,00\s€ encaissés/);
 await expect(p.locator('.yl-pay tbody tr').nth(1)).toContainText('Échoué');
 // « Actualiser » reads this shop again (and the list behind it): one more request each, nothing written.
 expect(await calls('shop')).toBe(1);
 await expect(p.locator('[data-yl="refresh"]')).toHaveCount(1);
 await p.locator('[data-yl="refresh"]').click();
 await expect.poll(()=>calls('shop')).toBe(2);
 await expect(p.locator('[data-yl="refresh"]')).toBeEnabled();
 await expect(p.locator('#yl-title')).toHaveText('Barbier <b>Fictif</b>');
 // A subscribed shop has no trial to extend; one suspend button, one link to its public page, same tab.
 await expect(p.locator('[data-yl="trial"]')).toHaveCount(0);
 await expect(p.locator('[data-yl="suspend"]')).toHaveCount(1);
 await expect(p.locator('a[href="https://fidelite.dzoft.com/s/commerce-invente"]')).not.toHaveAttribute('target','_blank');
 expect(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length-new Set(ids).size;})).toBe(0);
 await fits();
 if(mobile)await page.screenshot({path:info.outputPath('yl-shop-mobile.png'),fullPage:true});else await page.screenshot({path:info.outputPath('yl-shop-desktop.png'),fullPage:true});
 // Suspend from the shop's page, then restore.
 await p.locator('[data-yl="suspend"]').click();
 await expect(p.locator('#yl-reason')).toBeFocused();
 await p.locator('#yl-reason').fill('Impayé depuis deux mois');
 await p.locator('.yl-form button[type="submit"]').click();
 await expect(p.locator('.yl-notice')).toHaveText('Commerce suspendu.');
 await expect(p.locator('.yl-head')).toContainText('Suspendu');
 await expect(p.locator('.yl-journal li').first()).toContainText('Commerce suspendu (motif : Impayé depuis deux mois)');
 page.once('dialog',d=>d.accept());
 await p.locator('[data-yl="restore"]').click();
 await expect(p.locator('.yl-notice')).toHaveText('Commerce rétabli.');
 // Back to the list by the breadcrumb, then the shop on trial.
 await p.locator('.yl-crumb a[href="#/yourloyalty"]').click();
 await expect(p.locator('#yl-rows tr')).toHaveCount(3);
 await p.locator('#yl-rows a.yl-open').nth(1).click();
 await expect(p.locator('#yl-title')).toHaveText('Salon Inventé');
 await expect(p.locator('.yl-notice')).toHaveCount(0);
 await expect(p.locator('.yl-block').filter({hasText:'Paiements reçus'})).toContainText('Aucun paiement pour le moment.');
 // Extend the trial: opening and closing the form sends nothing; 30 days by default; one request.
 await p.locator('[data-yl="trial"]').click();
 await expect(p.locator('#yl-days')).toBeFocused();await expect(p.locator('#yl-days')).toHaveValue('30');
 await p.locator('[data-yl="close"]').click();
 await expect(p.locator('[data-yl-trial]')).toHaveCount(0);
 expect(await calls('extend_trial')).toBe(0);
 await p.locator('[data-yl="trial"]').click();
 await p.locator('#yl-days').selectOption('14');
 if(mobile){await fits();await page.screenshot({path:info.outputPath('yl-trial-mobile.png'),fullPage:true});}
 await p.locator('[data-yl-trial] button[type="submit"]').click();
 await expect(p.locator('.yl-notice')).toHaveText('Essai prolongé de 14 jours.');
 await expect(p.locator('.yl-head')).toContainText('Essai jusqu’au 7 janv. 2100');
 await expect(p.locator('.yl-journal li').first()).toContainText('Essai prolongé (14 jours)');
 expect(await page.evaluate(()=>window.__fnCalls.filter(c=>c.body.action==='extend_trial').map(c=>c.body))).toEqual([{action:'extend_trial',shop_id:'22222222-2222-4222-8222-222222222222',days:14}]);
 expect(await page.evaluate(()=>window.__syntheticCalls.filter(c=>/^(insert|update):/.test(c)).length)).toBe(0);
 // English admin.
 await page.evaluate(()=>{document.documentElement.lang='en';document.dispatchEvent(new Event('dzoft:locale-change'));});
 await expect(p.locator('[data-yl="trial"]')).toHaveText('Extend the trial…');
 await expect(p.locator('.yl-journal li').first()).toContainText('Trial extended (14 days)');
 await expect(p.locator('.yl-block').filter({hasText:'Payments received'})).toContainText('No payment yet.');
 // Opened straight at its address, Stripe unreadable: a plain sentence, never an amount.
 await page.goto('admin/?ylPayments=off#/yourloyalty/11111111-1111-4111-8111-111111111111',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#yl-title')).toHaveText('Barbier <b>Fictif</b>');
 await expect(page.locator('#v-dash')).toBeHidden();
 await expect(page.locator('#yl-console')).toContainText('n’ont pas pu être lus chez Stripe');
 await expect(page.locator('#yl-console .yl-pay')).toHaveCount(0);
 // A shop that does not exist: a plain sentence.
 await page.goto('admin/#/yourloyalty/99999999-9999-4999-8999-999999999999',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#yl-console')).toContainText('Ce commerce n’existe pas ou n’existe plus.');
 expect(errors).toEqual([]);
});

test('Quote editor: a draft can be deleted (asked first, to the bin); a sent or signed quote never',async({page})=>{
 await syntheticOwner(page);
 const q='0f1e2d3c-4b5a-4697-8877-665544332211',btn=page.locator('#b-delete');
 await page.goto('admin/devis.html?q='+q,{waitUntil:'domcontentloaded'}); // signed
 await expect(page.locator('#sync')).toContainText('enregistré');await expect(btn).toBeHidden();
 await page.goto('admin/devis.html?quoteDraft=1&q='+q,{waitUntil:'domcontentloaded'});
 await expect(btn).toBeVisible();
 let answer=false,asked='';page.on('dialog',d=>{asked=d.message();answer?d.accept():d.dismiss();});
 const deleted=()=>page.evaluate(()=>sessionStorage.getItem('deletedQuote'));
 await btn.click();
 expect(asked).toContain('Supprimer ce brouillon ?');expect(await deleted()).toBeNull(); // « no »
 answer=true;
 await page.evaluate(()=>{window.__syntheticQuote.shared=true;}); // sent meanwhile from another tab
 await btn.click();
 await expect(page.locator('#sync')).toContainText('non supprimé');await expect(btn).toBeHidden();expect(await deleted()).toBeNull();
 await page.reload({waitUntil:'domcontentloaded'});await expect(btn).toBeVisible();
 await btn.click();
 await expect(page).toHaveURL(/\/admin\/#\/devis$/);
 expect(await deleted()).toBe(q);
});

test('Quote editor: VAT box asks before adding VAT, and a new quote starts without VAT',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 const box=page.locator('#novat');
 await expect(page.locator('#sync')).toContainText('enregistré');
 await expect(box).toBeChecked();
 const before=await page.locator('#t-ttc').textContent();
 const asked=[];let answer=false;page.on('dialog',d=>{asked.push(d.message());answer?d.accept():d.dismiss();});
 await box.click();
 expect(asked[0]).toContain('Ajouter 20 % de TVA à ce devis ?');
 await expect(box).toBeChecked(); // « no »: nothing changes
 await expect(page.locator('#t-ttc')).toHaveText(before);
 await expect(page.locator('#r-vat')).toBeHidden();
 answer=true;await box.click();
 await expect(box).not.toBeChecked();await expect(page.locator('#r-vat')).toBeVisible();
 await box.click(); // ticking it again never asks
 await expect(box).toBeChecked();expect(asked).toHaveLength(2);
 // the local editor: « Nouveau devis » ticks the box again
 await page.goto('admin/devis.html',{waitUntil:'load'});
 await box.click();await expect(box).not.toBeChecked();
 await page.locator('#b-new').click();
 await expect(box).toBeChecked();await expect(page.locator('#r-vat')).toBeHidden();
});

test('Quote editor: « + Vidéo de présentation » sets « no change after the final file »',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 const fix=page.locator('[data-k="fix"]');
 await expect(fix).toBeVisible();
 await fix.fill('Gratuites pendant 1 mois après la livraison');
 await page.locator('.add[data-preset="6"]').click();
 await expect(fix).toHaveValue('Deux séries de corrections avant le fichier final ; aucune après sa remise');
 await expect(page.locator('#excl')).toContainText('Toute modification après la remise du fichier final (nouveau devis)');
 // a second video does not add the line twice, and Roland's own wording is never overwritten
 await fix.fill('Trois séries de corrections');
 await page.locator('.add[data-preset="6"]').click();
 await expect(fix).toHaveValue('Trois séries de corrections');
 expect((await page.locator('#excl').innerText()).split('Toute modification après la remise').length-1).toBe(1);
 expect(errors).toEqual([]);
});

test('Marketing: menu entry, requests with their vision, quotes with marketing lines',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/?marketingFixture=1&flyerCatalogue=1#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const entry=page.locator('#app .side [data-route="marketing"]');
 await expect(entry).toHaveText(/Marketing/);
 if(!(await entry.isVisible()))await page.locator('#app .side .dzoft-v6-more').click(); // phone bar « Plus »
 await entry.click();
 await expect(page).toHaveURL(/#\/marketing$/);
 await expect(entry).toHaveAttribute('aria-current','page');
 const box=page.locator('#v-marketing');
 await expect(box).toBeVisible();
 await expect(box).toContainText('Comment procéder');
 await expect(box.locator('.lead')).toHaveCount(1);
 await expect(box.locator('.lead')).toContainText('Synthetic Baker');
 await expect(box.locator('.lead .brief')).toContainText('Public visé');
 await expect(box.locator('.lead .brief')).toContainText('Instagram, Flyers ou affiches');
 await expect(box).not.toContainText('Synthetic Plumber');
 await expect(box.locator('table').last()).toContainText('Flyer recto');
 await expect(page.locator('#dzoft-header-section')).toHaveText('Marketing');
 // Catalogue prices for marketing and video, read only, with the way to change them.
 const prices=box.locator('.mk-prices');
 await expect(prices).toContainText('Flyer recto');
 await expect(prices).toContainText('150,00');
 await expect(prices).toContainText('Gestion des réseaux sociaux');
 await expect(prices).not.toContainText('Page supplémentaire');
 await expect(prices.locator('a[href="#/catalogue"]')).toBeVisible();
 await expect(box.getByRole('button',{name:'Créer le devis'})).toBeVisible();
 expect(errors).toEqual([]);
});

test('Quote editor: marketing buttons add their lines and what the price does not cover',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 await page.locator('.add[data-preset="9"]').click();
 await page.locator('.add[data-preset="10"]').click();
 await expect(page.locator('#excl')).toContainText('L’impression des flyers et les frais d’envoi');
 await expect(page.locator('#excl')).toContainText('Le budget publicitaire (payé directement aux plateformes)');
 await expect(page.locator('body')).toContainText('300,00 € / mois');
});

/* 23 Dec 2026 (Roland: some texts were still in French with English chosen). Every admin screen is opened in English; any
   French label left, visible or folded, fails here. Allowed: what clients or Roland typed, and the quote itself. */
const FRENCH=/[àâçèêëîïôùûœ«»]|[a-z]é|É|\b(le|la|les|des|du|une|un|est|pas|pour|avec|vos|votre|vous|dans|aucune?|sans|devis|factures?|paiements?|projets?|enregistrer|ajouter|supprimer|modifier|annuler|fermer|ouvrir|envoyer|voir|jours?|mois|montant|adresse|suivi|demandes?|travaux|livrables?|ensemble|contenu|formulaire|facultatif|rapide|avant|ajouts|chiffrage|forfait|fichier|outil|relier|sauvegarde|recharger|connexion)\b/i;
const OWN=/^Connexion$|Page supplémentaire|Conception et mise en page|^À partir de 150 €|familles du quartier|Flyers ou affiches|^Moins de 100 € par mois$|Une image chaleureuse|^un site\.$|Ajouts demandés|Photo floutée|Écran|demande \| Blurred photo|^E\.g\./;
const ENGLISH_SCREENS=[
 ...['tableau-de-bord','clients','devis','projets','marketing','comptabilite','messages','parametres','catalogue','demandes','corbeille'].map(r=>'admin/?marketingFixture=1&invoiceFixture=1&messagesFixture=1#/'+r),
 ...['overview','work','billing','documents','messages'].map(t=>'admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&summaryFixture=1&invoiceFixture=1&messagesFixture=1#'+t),
 'admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&draftFixture=1#billing/c-changes','admin/devis.html','admin/devis.html?q=0f1e2d3c-4b5a-4697-8877-665544332211'];
for(const url of ENGLISH_SCREENS)test('Admin in English, no French label left: '+url.replace(/0f1e[^&#]*/,'…'),async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 await syntheticOwner(page);
 await page.goto(url,{waitUntil:'load'});
 await expect(page.locator('html')).toHaveAttribute('lang','en');
 const left=()=>page.evaluate(([fr,own])=>{
  const FR=new RegExp(fr,'i'),OWN=new RegExp(own),out=[];
  const kept=el=>{const n=el.closest('[data-no-translate],[data-translate]');return n&&n.hasAttribute('data-no-translate');};
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const p=n.parentElement,t=n.nodeValue.trim();if(t&&!p.closest('script,style,textarea,[contenteditable]')&&!kept(p)&&FR.test(t)&&!OWN.test(t))out.push(t);}
  document.querySelectorAll('[placeholder],[title],[aria-label]').forEach(el=>{if(!kept(el))['placeholder','title','aria-label'].forEach(a=>{const t=el.getAttribute(a)||'';if(FR.test(t)&&!OWN.test(t))out.push(a+': '+t);});});
  return out;},[FRENCH.source,OWN.source]);
 await expect.poll(left).toEqual([]);
 await page.waitForTimeout(400); // late panels
 expect(await left()).toEqual([]);
});

test('Admin in English: a choice shown in English still saves the French value, and questions are asked in English',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 await syntheticOwner(page);
 await page.goto('admin/?marketingFixture=1#/demandes',{waitUntil:'load'});
 const lead=page.locator('#leads .lead').first();
 await lead.locator('summary').click();
 const status=lead.locator('select[data-a="st"]');
 await expect(status.locator('option',{hasText:'contacted'})).toHaveCount(1);
 await page.evaluate(()=>{const own=RDsb.update;RDsb.update=(t,id,v)=>{window.__saved={t,v};return own(t,id,v);};});
 await status.selectOption({label:'contacted'});
 expect(await page.evaluate(()=>window.__saved)).toEqual({t:'leads',v:{status:'contactée'}});
 let asked='';page.on('dialog',d=>{asked=d.message();d.dismiss();});
 await page.locator('#leads .lead').first().locator('[data-a="del"]').evaluate(b=>b.click());
 expect(asked).toBe('Move this request to the bin? You can restore it.');
 // What people typed is never touched, even when it is exactly a known label.
 const kept=await page.evaluate(async()=>{const d=document.createElement('div');d.innerHTML='<p>Annuler</p><p data-no-translate>Annuler</p><textarea>Annuler</textarea><p contenteditable>Annuler</p><p data-no-translate><b data-translate>Annuler</b></p>';
  document.body.appendChild(d);await new Promise(r=>setTimeout(r,100));return [...d.children].map(x=>x.textContent);});
 expect(kept).toEqual(['Cancel','Annuler','Annuler','Annuler','Cancel']);
});

test('Quote editor in English: buttons are translated, the quote the client signs stays in French',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 await syntheticOwner(page);
 await page.goto('admin/devis.html',{waitUntil:'load'});
 await expect(page.locator('#adders [data-preset="8"]')).toHaveText('+ One-sided flyer');
 await page.locator('#adders [data-preset="8"]').click();
 await expect(page.locator('#lines input.label').first()).toHaveValue('Flyer recto');
 await expect(page.locator('#sheet .meta h2')).toHaveText('DEVIS');
 await expect(page.locator('#t-label')).toHaveText('Net à payer');
 await expect(page.locator('#lines select option:checked').last()).toHaveText(/^(forfait|unité|jour|mois)$/);
});

/* 23 Dec 2026 (Roland): the invoice leaves as a PDF, the client area is the second way to find it. */
async function openInvoiceWindow(page,query=''){
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1'+query,{waitUntil:'load'});
 await page.locator('[data-project-tab="billing"]').click();
 await page.locator('#invs .invr').filter({hasText:'F-2026-0003'}).locator('[data-a="invoice-send"]').click();
 const d=page.locator('#invoice-send');
 await expect(d.locator('[data-pdf-state]')).toContainText('PDF prêt');
 return d;
}
const sentInvoices=page=>page.evaluate(()=>(window.__fnCalls||[]).filter(c=>c.name==='send-invoice').map(c=>c.body));

test('Invoice e-mail: asked first, sent once with exactly the text on screen, then shown under the invoice',async({page})=>{
 const d=await openInvoiceWindow(page);
 const asked=[];let answer=false;page.on('dialog',x=>{asked.push(x.message());answer?x.accept():x.dismiss();});
 await d.locator('[data-msg]').fill('Mon texte à moi.\nDeuxième ligne.');
 await d.locator('[data-send]').click();
 expect(asked[0]).toContain('avec son PDF à demo@example.invalid');
 expect(await sentInvoices(page)).toEqual([]); // « no »: nothing leaves
 answer=true;
 await d.locator('[data-send]').click();
 await expect(d.locator('[data-out]')).toContainText('E-mail envoyé à demo@example.invalid avec le PDF');
 const calls=await sentInvoices(page);
 expect(calls).toHaveLength(1);
 expect(calls[0]).toMatchObject({invoice_id:'unpaid-final',to:'demo@example.invalid',subject:'Facture F-2026-0003 · DZOFT',message:'Mon texte à moi.\nDeuxième ligne.'});
 expect(calls[0].request_key).toMatch(/^[0-9a-f-]{36}$/);
 await d.locator('[data-later]').click();
 await expect(page.locator('#invs .invr').filter({hasText:'F-2026-0003'})).toContainText('Envoyée par e-mail avec le PDF le');
});

test('Invoice e-mail: another address is pointed out, and an unconfirmed send keeps its key so it cannot leave twice',async({page})=>{
 const d=await openInvoiceWindow(page);
 let asked='';page.on('dialog',x=>{asked=x.message();x.accept();});
 await page.evaluate(()=>{window.__sendFails='Pas de réponse';});
 await d.locator('[data-recipient]').fill('autre@example.com');
 await d.locator('[data-send]').click();
 expect(asked).toContain('n’est pas l’adresse de la fiche client');
 await expect(d.locator('[data-out]')).toContainText('Envoi non confirmé');
 await d.locator('[data-send]').click();
 await expect.poll(async()=>(await sentInvoices(page)).length).toBe(2);
 const [a,b]=await sentInvoices(page);
 expect(a.request_key).toBe(b.request_key);
});

test('Invoice on a phone: the share menu receives the PDF itself and the message; cancelling says nothing was sent',async({page},testInfo)=>{
 await page.addInitScript(()=>{
  navigator.canShare=x=>!!(x&&x.files&&x.files.length);
  navigator.share=async x=>{window.__shared={name:x.files[0].name,type:x.files[0].type,text:x.text,head:await x.files[0].slice(0,5).text()};if(window.__cancelShare)throw new DOMException('no','AbortError');};
 });
 const d=await openInvoiceWindow(page);
 if(!testInfo.project.name.includes('mobile')){ // computer: WhatsApp chat + downloaded PDF
  await expect(d.locator('[data-share]')).toBeHidden();await expect(d.locator('[data-wa-open]')).toBeVisible();return;
 }
 await expect(d.locator('[data-wa-open]')).toBeHidden();
 await d.locator('[data-share]').click();
 await expect(d.locator('[data-out]')).toContainText('PDF remis à l’application choisie');
 const shared=await page.evaluate(()=>window.__shared);
 expect(shared).toMatchObject({name:'F-2026-0003.pdf',type:'application/pdf',head:'%PDF-'});
 expect(shared.text).toContain('Vous pouvez aussi la retrouver dans votre espace client');
 await page.evaluate(()=>{window.__cancelShare=true;});
 await d.locator('[data-share]').click();
 await expect(d.locator('[data-out]')).toContainText('Rien n’a été envoyé');
 const fit=await d.evaluate(e=>e.scrollWidth<=e.clientWidth);expect(fit).toBe(true);
});

/* 23 Dec 2026 (Roland): the reminder leaves with the invoice PDF too. */
test('Payment reminder: the PDF goes with the e-mail, and with WhatsApp (share menu on a phone, download on a computer)',async({page},testInfo)=>{
 const mobile=testInfo.project.name.includes('mobile');
 await page.addInitScript(()=>{navigator.canShare=x=>!!(x&&x.files);navigator.share=async x=>{window.__shared={name:x.files[0].name,text:x.text};};});
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211&invoiceFixture=1',{waitUntil:'load'});
 await page.evaluate(()=>{window.__chat={closed:false,close(){},location:{}};window.open=()=>window.__chat;});
 await page.evaluate(()=>{window.DzoftReminder.open('0f1e2d3c-4b5a-4697-8877-665544332211','unpaid-final');}); // the button saves the project first, which this fixture refuses
 const d=page.locator('#payment-reminder');
 await expect(d.locator('[data-pdf-note]')).toContainText('Le PDF part avec le message : F-2026-0003.pdf');
 await page.waitForTimeout(300);
 await d.locator('[data-wa]').check();
 const saved=mobile?null:page.waitForEvent('download');
 await d.locator('[data-send]').click();
 await expect(d.locator('[data-outcome]')).toContainText('E-mail envoyé au service de messagerie');
 const sends=await page.evaluate(()=>window.__fnCalls.filter(c=>c.name==='payment-reminder'&&c.body.action!=='preview').map(c=>c.body));
 expect(sends.map(x=>x.action)).toEqual(['email','whatsapp']);
 expect(sends[0].attach_pdf).toBe(true);
 if(mobile){
  expect(await page.evaluate(()=>window.__chat.location.href)).toBeUndefined();
  await d.locator('[data-share]').click();
  await expect(d.locator('[data-share-out]')).toContainText('PDF remis à l’application choisie');
  expect(await page.evaluate(()=>window.__shared)).toEqual({name:'F-2026-0003.pdf',text:'Bonjour, la facture est en pièce jointe (PDF).'});
 }else{
  expect((await saved).suggestedFilename()).toBe('F-2026-0003.pdf');
  expect(await page.evaluate(()=>window.__chat.location.href)).toContain('https://wa.me/');
 }
});

/* 23 Dec 2026 (Roland): a new quote prepared from an existing project, finished ones included. Invented data only. */
const PRJ='11111111-1111-4111-8111-111111111111';
async function openPrepare(page){
 await syntheticOwner(page);
 await page.addInitScript(()=>{window.__opened=[];window.open=u=>{window.__opened.push(String(u));return {opener:null};};
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{window.__copied=t;return Promise.resolve();}}});});
 await page.goto('admin/?prepareFixture=1#/marketing',{waitUntil:'domcontentloaded'});
 await page.locator('#marketing [data-a="prepare"]').click();
 const d=page.locator('#mkp-dialog');await expect(d).toBeVisible();return d;
}
test('Marketing, prepare from a project: one draft with the Catalogue prices, linked, original untouched, nothing sent',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const d=await openPrepare(page);
 await expect(d.locator('#mkp-project option')).toHaveCount(2); // signed projects only: no draft
 await expect(d.locator('#mkp-project option').first()).toContainText('(terminé)');
 await expect(d.locator('[data-mkp="create"]')).toBeDisabled();
 await d.locator('[data-service="flyer1"]').check();await d.locator('[data-service="flyer2"]').check();
 await expect(d.locator('[data-service="flyer1"]')).not.toBeChecked(); // one flyer format at a time
 await expect(d.locator('#mkp-total')).toContainText('250,00');
 await d.locator('[data-service="flyer2"]').uncheck();await d.locator('[data-service="video"]').check();
 await expect(d.locator('#mkp-total')).toContainText('payé en totalité avant de commencer');
 await expect(d.locator('#mkp-summary')).toHaveValue(/Application mobile iPhone et Android \(devis D-2026-011, signé le 2 novembre 2026\)/);
 const before=await page.evaluate(id=>JSON.stringify(window.__pq.find(q=>q.id===id)),PRJ);
 const called=await page.evaluate(()=>(window.__fnCalls||[]).length);
 await d.locator('[data-mkp="create"]').click();
 await expect(d.locator('#mkp-title')).toContainText(NEXT_QUOTE_NUMERO);
 const [made]=await page.evaluate(()=>window.__inserted);
 expect(made).toMatchObject({numero:NEXT_QUOTE_NUMERO,client_id:'fictional-client',source_quote_id:PRJ,total:450});
 expect(made).not.toHaveProperty('shared');expect(made).not.toHaveProperty('sent_at');
 expect(made.data.f).toMatchObject({cname:'Camille Exemple',caddr:'2 rue Fictive, 75000 Paris',ccontact:'camille.75@example.com · +33 6 11 22 33 44',novat:true,deppct:'100',fix:'Deux séries de corrections avant le fichier final ; aucune après sa remise'});
 // The private direction is on screen only: no trace of it in what is saved, and no client data in it.
 const prompt=await d.locator('#mkp-prompt').inputValue();
 expect(prompt).toContain('une application mobile');expect(prompt).toContain('QR code');
 for(const secret of ['Camille','Exemple','Café','Inventé','example.com','06 11','11 22','Fictive','D-2026','1500'])expect(prompt).not.toContain(secret);
 expect(JSON.stringify(made)).not.toContain('Scènes :');
 await d.locator('[data-mkp="copy-prompt"]').click();
 expect(await page.evaluate(()=>window.__copied)).toBe(prompt);
 // The message is ready; WhatsApp only opens.
 await expect(d.locator('#mkp-message')).toHaveValue(/^Bonjour Camille,[\s\S]*vos idées/);
 expect(await page.evaluate(()=>window.__opened)).toEqual([]);
 await d.locator('[data-mkp="wa"]').click();
 expect(await page.evaluate(()=>window.__opened[0])).toContain('https://wa.me/33611223344?text=');
 // Only one write in all: the new draft. No update, no e-mail, no function call.
 const calls=await page.evaluate(()=>window.__syntheticCalls.filter(c=>/^(insert|update|remove):/.test(c)));
 expect(calls).toEqual(['insert:quotes']);
 // Server functions called since the click: none that could send (the dashboard card only reads yourloyalty).
 expect(await page.evaluate(n=>window.__fnCalls.slice(n).map(c=>c.name).filter(x=>x!=='yourloyalty-summary'),called)).toEqual([]);
 expect(await page.evaluate(id=>JSON.stringify(window.__pq.find(q=>q.id===id)),PRJ)).toBe(before);
 expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await d.getByRole('button',{name:'Fermer'}).click();
 await expect(page.locator('#marketing table').last()).toContainText(NEXT_QUOTE_NUMERO);
 expect(errors).toEqual([]);
});
test('Marketing, prepare with analysis: AI-video lines at prix à fixer, composed draft, nothing sent',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const d=await openPrepare(page);
 await d.locator('[data-service="videoai"]').check();
 await expect(d.locator('[data-mkp="create"]')).toBeDisabled(); // analyse first
 await d.locator('#mkp-intent').fill('Deux vidéos IA : une histoire et le lieu connecté avec QR code, sans paroles, pas de tournage');
 await d.locator('[data-mkp="analyse"]').click();
 await expect(d.locator('#mkp-analysis')).toContainText('Vidéo 1 — histoire');
 await expect(d.locator('#mkp-analysis')).toContainText('Vidéo 2 — lieu connecté');
 await expect(d.locator('#mkp-analysis')).toContainText('Ce devis ne comprend pas');
 await expect(d.locator('#mkp-excl')).toHaveValue(/voix off/);
 await expect(d.locator('#mkp-conditions')).toHaveValue(/intelligence artificielle/);
 await expect(d.locator('[data-mkp="create"]')).toBeDisabled(); // prices still à fixer
 const prices=d.locator('[data-line-price]');
 for(let i=0;i<await prices.count();i++){
  if(await prices.nth(i).inputValue()==='')await prices.nth(i).fill('100');}
 await expect(d.locator('#mkp-total')).toContainText('Total');
 await d.locator('[data-mkp="create"]').click();
 await expect(d.locator('#mkp-title')).toContainText('créé');
 const [made]=await page.evaluate(()=>window.__inserted);
 expect(made.source_quote_id).toBe(PRJ);
 expect(made.total).toBeGreaterThan(500);
 expect(made.data.f.deppct).toBe('50');
 expect(made.data.f.notes).toContain('intelligence artificielle');
 expect(made.brief_snapshot.kind).toBe('prepare-from-project');
 expect(JSON.stringify(made.data)).not.toContain('brief_snapshot');
 expect(made).not.toHaveProperty('shared');expect(made).not.toHaveProperty('sent_at');
 const calls=await page.evaluate(()=>window.__syntheticCalls.filter(c=>/^(insert|update|remove):/.test(c)));
 expect(calls).toEqual(['insert:quotes']);
 expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 expect(errors).toEqual([]);
});
test('Marketing list: a video quote without its title line, linked quotes and extras are shown; prices appear once',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/?prepareFixture=1#/marketing',{waitUntil:'domcontentloaded'});
 const list=page.locator('#marketing table').last(),row=t=>list.locator('tbody tr').filter({hasText:t});
 await expect(row('D-2026-013').first()).toContainText('Lié à D-2026-011');
 await expect(row('D-2026-012-C1')).toContainText('Brouillon');
 await expect(row('D-2026-012-C1')).toContainText('450,00');
 await expect(list).not.toContainText('D-2026-012-C2'); // an extra that is not marketing
 await expect(list.locator('tbody tr')).toHaveCount(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true); // nothing wider than the phone
 const prices=page.locator('#marketing .mk-prices tbody tr');
 await expect(prices.filter({hasText:'Gestion des réseaux sociaux'})).toHaveCount(1);
 await expect(prices.filter({hasText:'Gestion des réseaux sociaux'})).toContainText('/ mois');
 await expect(prices.filter({hasText:/^Vidéo de présentation/})).toHaveCount(1);
 await row('D-2026-013').first().locator('[data-a="ideas"]').click();
 await expect(page.locator('#mkp-dialog #mkp-prompt')).toHaveValue(/QR code/);
});
test('Marketing, prepare from a project in English; the quote and the client message keep the client’s language',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 const d=await openPrepare(page);
 await expect(d).toContainText('Prepare from an existing project');
 await d.locator('[data-service="social"]').check();
 await expect(d.locator('#mkp-total')).toContainText('a month');
 await d.locator('[data-service="video"]').check();
 await d.locator('[data-mkp="create"]').click();
 await expect(d.locator('#mkp-prompt')).toHaveValue(/^Create a 30-second/);
 await expect(d.locator('#mkp-message')).toHaveValue(/^Bonjour Camille/);
 const [made]=await page.evaluate(()=>window.__inserted);
 expect(made.total).toBe(450); // the monthly service is never in the one-off total
 expect(made.data.lines.filter(l=>!l.h).map(l=>[l.l,l.u,l.p])).toEqual([['Script','forfait',100],['Animation et montage','forfait',300],['Musique libre de droits et deux séries de corrections','forfait',50],['Gestion des réseaux sociaux','mois',300]]);
});
test('Linked quotes: the project names its quotes, and the quote names its project',async({page})=>{
 await syntheticOwner(page);
 await page.goto('admin/suivi.html?prepareFixture=1&q='+PRJ,{waitUntil:'domcontentloaded'});
 await expect(page.locator('#linked-quotes')).toContainText('Devis préparés depuis ce projet : D-2026-013 (brouillon)');
 await expect(page.locator('.workspace-intro #linked-quotes')).toBeVisible(); // under the title, whatever the tab
 await page.goto('admin/devis.html?prepareFixture=1&q=33333333-3333-4333-8333-333333333333',{waitUntil:'domcontentloaded'});
 await expect(page.locator('#linked-quotes')).toContainText('Préparé depuis le projet D-2026-011 (signé)');
 await expect(page.locator('#linked-quotes')).toBeVisible();
 const [bar,sheet]=await page.evaluate(()=>['#linked-quotes','#sheet'].map(s=>document.querySelector(s).getBoundingClientRect().left));
 expect(Math.abs(bar-sheet)).toBeLessThan(3); // aligned with the quote, not under the menu
 await page.emulateMedia({media:'print'});
 await expect(page.locator('#linked-quotes')).toBeHidden(); // never on paper
});

/* 23 Dec 2026 (Roland): « I need to be able to choose the options ». */
test('Marketing, prepare from a project: the owner ticks each part and option of the video, nothing is added for them',async({page})=>{
 const d=await openPrepare(page);
 await expect(d.locator('#mkp-video')).toBeHidden();
 await d.locator('[data-service="video"]').check();
 await expect(d.locator('#mkp-video')).toBeVisible();
 await expect(d.locator('[data-option]:checked')).toHaveCount(0);
 await d.locator('[data-part="script"]').uncheck();
 await expect(d.locator('#mkp-total')).toContainText('350,00');
 await d.locator('[data-option="vertical"]').check();
 await expect(d.locator('#mkp-total')).toContainText('450,00');
 expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await d.locator('[data-mkp="create"]').click();
 await expect(d.locator('#mkp-prompt')).toHaveValue(/9:16/);
 const [made]=await page.evaluate(()=>window.__inserted);
 expect(made.data.lines.filter(l=>!l.h).map(l=>l.l)).toEqual(['Animation et montage','Musique libre de droits et deux séries de corrections','Version verticale (Instagram, TikTok, Stories)']);
});

/* 23 Dec 2026 (Roland): keep the video direction with its quote, for him only. */
test('Marketing: the private video direction is saved with its quote, found again, and never lost without a question',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const d=await openPrepare(page),box=d.locator('#mkp-prompt'),note=d.locator('#mkp-saved'),save=d.locator('[data-mkp="save-prompt"]');
 const before=await page.evaluate(id=>JSON.stringify(window.__pq.find(q=>q.id===id)),PRJ);
 await d.locator('[data-service="video"]').check();await d.locator('[data-mkp="create"]').click();
 await expect(note).toContainText('pas encore enregistrée');
 const mine='Mes idées : bleu et or.\nDeuxième ligne.';
 await box.fill(mine);await expect(note).toHaveText('Modifications non enregistrées.');
 // Closing, Escape and « Relire le devis » ask first; saying no keeps the window and the text.
 const asked=[];let answer=false;page.on('dialog',x=>{asked.push(x.message());return answer?x.accept():x.dismiss();});
 await d.getByRole('button',{name:'Fermer'}).click();await d.getByRole('link',{name:'Relire le devis'}).click();
 expect(asked).toHaveLength(2);await expect(d).toBeVisible();await expect(box).toHaveValue(mine);
 // A failed save says so and keeps the text unsaved.
 await page.evaluate(()=>{window.__saveFails=true;});await save.click();
 await expect(note).toContainText('Non enregistrée : Réseau indisponible');await expect(box).toHaveValue(mine);
 await page.evaluate(()=>{window.__saveFails=false;});await save.click();
 await expect(note).toContainText('Direction enregistrée');
 expect(await page.evaluate(()=>window.__dirSaves)).toEqual([['44444444-4444-4444-8444-444444444444',mine]]);
 expect(await d.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
 await d.getByRole('button',{name:'Fermer'}).click();await expect(d).toBeHidden();expect(asked).toHaveLength(2);
 // Found again from the list, with its line breaks.
 const again=page.locator('#marketing table').last().locator('tbody tr').filter({hasText:NEXT_QUOTE_NUMERO}).locator('[data-a="ideas"]');
 await again.click();await expect(box).toHaveValue(mine);await expect(note).toHaveText('Votre version enregistrée.');
 await box.fill('autre');await page.keyboard.press('Escape');await expect.poll(()=>asked.length).toBe(3);await expect(d).toBeVisible();
 answer=true;await d.getByRole('button',{name:'Fermer'}).click();await expect(d).toBeHidden();
 // Emptied and saved: the automatic suggestion comes back.
 await again.click();await expect(box).toHaveValue(mine);await box.fill('  ');await save.click();await expect(note).toContainText('Direction effacée');
 await d.getByRole('button',{name:'Fermer'}).click();await again.click();await expect(box).toHaveValue(/Scènes :/);
 expect(await page.evaluate(id=>JSON.stringify(window.__pq.find(q=>q.id===id)),PRJ)).toBe(before);
 expect(await page.evaluate(()=>window.__opened)).toEqual([]);expect(errors).toEqual([]);
});

/* 23 Dec 2026 (Roland): delete a draft from the Marketing list. */
for(const en of [false,true])test('Marketing list: a draft has its own delete button, asked first, to the bin'+(en?' (English)':''),async({page})=>{
 if(en)await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 await syntheticOwner(page);await page.goto('admin/?prepareFixture=1#/marketing',{waitUntil:'domcontentloaded'});
 const list=page.locator('#marketing .mk-list'),row=list.locator('tbody tr').filter({hasText:'D-2026-013'}),del=row.locator('[data-a="mk-del"]');
 await expect(del).toHaveText(en?'Delete':'Supprimer');await expect(row).toContainText(en?'Draft':'Brouillon');
 await expect(list.locator('[data-a="mk-del"]')).toHaveCount(1); // never on an extra
 const asked=[];let answer=false;page.on('dialog',x=>{asked.push(x.message());return answer?x.accept():x.dismiss();});
 const gone=()=>page.evaluate(()=>window.__pq.filter(q=>q.deleted_at).map(q=>q.numero));
 await del.click();await expect.poll(()=>asked.length).toBe(1);expect(asked[0]).toContain(en?'Delete draft D-2026-013?':'Supprimer le brouillon D-2026-013 ?');
 expect(await gone()).toEqual([]);await expect(del).toBeEnabled();
 answer=true;await page.evaluate(()=>{window.__pq[2].shared=true;}); // sent meanwhile from another tab
 await del.click();await expect(row).toBeVisible();await expect(del).toHaveCount(0);expect(await gone()).toEqual([]);
 await page.evaluate(()=>{window.__pq[2].shared=false;});
 await page.locator('[data-a="prepare"]').click();await page.locator('#mkp-dialog [data-service="video"]').check();await page.locator('#mkp-dialog [data-mkp="create"]').click();
 await page.locator('#mkp-dialog .sd-pick-actions [value="cancel"]').click(); // a second draft; the list is read again
 await expect(list.locator('[data-a="mk-del"]')).toHaveCount(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await del.click();await expect(row).toHaveCount(0);await expect(list).toContainText(NEXT_QUOTE_NUMERO);
 expect(await gone()).toEqual(['D-2026-013']); // only the chosen one
});

/* 23 Dec 2026: a client withdrew online. */
for(const en of [false,true])test('Online withdrawal in the admin: first in « À faire », red notice on the project, marked as handled'+(en?' (English)':''),async({page})=>{
 if(en)await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 await syntheticOwner(page);
 await page.goto('admin/?withdrawFixture=1#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 await expect(page.locator('body')).toContainText(en?/Withdrawal by Camille Exemple · D-2026-010: stop the work and refund by 06\/01\/2027/:/Rétractation de Camille Exemple · D-2026-010 : arrêter le travail et rembourser au plus tard le 06\/01\/2027/);
 await page.goto('admin/suivi.html?withdrawFixture=1&q=0f1e2d3c-4b5a-4697-8877-665544332211',{waitUntil:'domcontentloaded'});
 const box=page.locator('#withdrawal-notice');
 await expect(box).toBeVisible();await expect(box).toContainText(en?'refund the sums paid by 6 January 2027':'remboursez les sommes versées au plus tard le 6 janvier 2027');
 let answer=false;page.on('dialog',d=>answer?d.accept():d.dismiss());
 await box.getByRole('button').click();expect(await page.evaluate(()=>window.__wdSaves)).toBeUndefined();
 answer=true;await box.getByRole('button').click();
 await expect(box).toContainText(en?'Handled on':'Traitée le');expect(await page.evaluate(()=>window.__wdSaves)).toEqual([['wd1','handled_at']]);
});

/* Phase 3 (29 Dec 2026): dossier hub, Aujourd'hui inbox, Brand Kit BK1 pre-migration. */
test('Phase 3: Aujourd’hui inbox, client dossier tabs and brand kit fallback',async({page})=>{
 await syntheticOwner(page);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('admin/?brandFixture=1&invoiceFixture=1&messagesFixture=1#/tableau-de-bord',{waitUntil:'domcontentloaded'});
 const today=page.locator('#dz-today');
 await expect(today).toBeVisible();
 await expect(today).toContainText(/Aujourd’hui|Today/);
 await expect(today.locator('.dz-row').first()).toBeVisible();
 await page.goto('admin/?brandFixture=1&invoiceFixture=1&messagesFixture=1#/clients',{waitUntil:'domcontentloaded'});
 await page.locator('.v4-client-card a[href="#/dossier/fictional-client"]').first().click();
 await expect(page).toHaveURL(/#\/dossier\/fictional-client$/);
 const dossier=page.locator('#v-dossier');
 await expect(dossier).toBeVisible();
 await expect(dossier).toContainText('Synthetic Test Customer');
 await expect(dossier.locator('.dz-tabs a')).toHaveCount(8);
 await dossier.locator('.dz-tabs a[href$="/devis"]').click();
 await expect(dossier).toContainText('D-SYNTHETIC-001');
 await dossier.locator('.dz-tabs a[href$="/marque"]').click();
 await expect(dossier).toContainText(/Kit de marque|Brand kit/);
 await expect(dossier).toContainText(/cet appareil|this device/); // pre-migration fallback, labelled
 await expect(dossier).toContainText(/Importer depuis GitHub|Import from GitHub/); // BK2 review-only import
 await expect(dossier.locator('#dz-gh-repo')).toBeVisible();
 await expect(dossier.locator('#dz-gh-scan')).toBeVisible();
 await expect(dossier.locator('#dz-gh-import')).toHaveCount(0); // nothing to import before a scan + ticks
 await dossier.locator('[data-kit="displayName"]').fill('Example Ltd');
 await dossier.locator('#dz-brand-save').click();
 await expect(dossier.locator('#dz-brand-msg')).toContainText(/enregistré|saved/i);
 await dossier.locator('.dz-tabs a[href$="/messages"]').click();
 await expect(dossier.locator('a[href="#/messages/fictional-client"]').first()).toBeVisible();
 expect(errors).toEqual([]);
});
for(const en of [false,true])test('Assistant: off it sends nothing, on it asks once, shows the answer as text and opens the project read'+(en?' (English)':''),async({page},info)=>{
 await syntheticOwner(page);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 if(en)await page.addInitScript(()=>localStorage.setItem('dzoft-ui-locale','en'));
 const fits=async()=>{const w=await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.clientWidth]);expect(w[0]).toBeLessThanOrEqual(w[1]+1);};
 const answerWith=on=>page.evaluate(on=>{const f=window.RDsb.fn;window.__asked=[];window.RDsb.fn=(name,body)=>{if(name!=='admin-assistant')return f(name,body);
  if(body.action==='status')return Promise.resolve({on,limit:20});window.__asked.push(body);
  if(window.__asked.length===2)return Promise.reject(Object.assign(new Error('daily_limit'),{status:429}));
  return Promise.resolve({answer:'## Prix\n- **50 €** <img src=x onerror="window.__bad=1">',cut:false,sources:[{id:'0f1e2d3c-4b5a-4697-8877-665544332211',number:'D-SYNTHETIC-001'}]});};},on);
 // Off: reached from the navigation like the others, one invented example, no form.
 await page.goto('admin/#/tableau-de-bord',{waitUntil:'domcontentloaded'});await answerWith(false);
 const navAssistant=page.locator('#app .side [data-route="assistant"]');
 if(!(await navAssistant.isVisible()))await page.locator('#app .side .dzoft-v6-more').click();
 await navAssistant.click();
 const p=page.locator('#as-page');await expect(p).toContainText(en?'The assistant is switched off':'L’assistant est éteint');
 await expect(page.locator('#dzoft-header-section')).toHaveText('Assistant');await expect(p.locator('form')).toHaveCount(0);expect(await page.evaluate(()=>window.__asked.length)).toBe(0);await fits();
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/off-'+info.project.name+(en?'-en':'')+'.png',fullPage:true});
 // On.
 await page.reload({waitUntil:'domcontentloaded'});await page.evaluate(()=>{window.DzoftAssistant.ui.state='idle';location.hash='#/parametres';});await answerWith(true);
 await page.evaluate(()=>{window.DzoftAssistant.ui.state='idle';location.hash='#/assistant';});
 await p.locator('#as-q').fill('Réservation en ligne ?');await p.getByRole('button',{name:en?'Ask':'Demander',exact:true}).click();
 await expect(p.locator('.as-a strong')).toHaveText('50 €');await expect(p.locator('.as-a img')).toHaveCount(0);expect(await page.evaluate(()=>window.__bad)).toBeUndefined();
 const sent=await page.evaluate(()=>window.__asked[0]);expect(sent.question).toBe('Réservation en ligne ?');expect(sent.prices.length).toBeGreaterThan(20);expect(sent.history).toEqual([]);
 await expect(p.locator('.as-foot a')).toHaveAttribute('href','suivi.html?q=0f1e2d3c-4b5a-4697-8877-665544332211');await expect(p.locator('#as-q')).toHaveValue('');await fits();
 if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/on-'+info.project.name+(en?'-en':'')+'.png',fullPage:true});
 // A refusal keeps the question and the earlier answer.
 await p.locator('#as-q').fill('Et le délai ?');await p.getByRole('button',{name:en?'Ask':'Demander',exact:true}).click();
 await expect(p.getByRole('alert')).toContainText(en?'Today’s limit':'Limite de questions');await expect(p.locator('#as-q')).toHaveValue('Et le délai ?');await expect(p.locator('.as-turn')).toHaveCount(1);
 expect(errors).toEqual([]);
});

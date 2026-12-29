const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=(p)=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');

test('French homepage embeds the YourLoyalty section with pricing and CTA',()=>{
 const html=read('index.html');
 assert.match(html,/id="fidelite"/);
 assert.match(html,/href="#fidelite">Fidélité</);
 assert.match(html,/Apple Wallet ou Google Wallet/);
 assert.match(html,/ni application à installer, ni compte à créer/);
 assert.match(html,/19&nbsp;€<\/b> par mois/);
 assert.match(html,/20 premiers commerces payants, prix garanti 12 mois/);
 assert.match(html,/29&nbsp;€ par mois ou 290&nbsp;€ par an/);
 assert.match(html,/30 jours gratuits, sans carte bancaire/);
 assert.match(html,/TVA non applicable, article 293&nbsp;B du CGI/);
 assert.match(html,/href="https:\/\/fidelite\.dzoft\.com\/" rel="noopener">Commencer l’essai gratuit/);
 // Price-list entry points at the section; footer keeps the external link.
 assert.match(html,/<li><a href="#fidelite"><span>Carte de fidélité YourLoyalty<\/span>/);
 assert.match(html,/href="https:\/\/fidelite\.dzoft\.com\/" rel="noopener">YourLoyalty — fidélité</);
});

test('English homepage embeds the YourLoyalty section with pricing and CTA',()=>{
 const html=read('en/index.html');
 assert.match(html,/id="loyalty"/);
 assert.match(html,/href="#loyalty">Loyalty</);
 assert.match(html,/Apple Wallet or Google Wallet/);
 assert.match(html,/install no app and create no account/);
 assert.match(html,/<b>€19<\/b> a month/);
 assert.match(html,/first 20 paying shops, price locked for 12 months/);
 assert.match(html,/€29 a month or €290 a year/);
 assert.match(html,/30 days free, no card required/);
 assert.match(html,/VAT not applicable, article 293 B/);
 assert.match(html,/href="https:\/\/fidelite\.dzoft\.com\/" rel="noopener">Start the free trial/);
 assert.match(html,/<li><a href="#loyalty"><span>YourLoyalty loyalty card<\/span>/);
 assert.match(html,/href="https:\/\/fidelite\.dzoft\.com\/" rel="noopener">YourLoyalty — loyalty cards</);
});

test('Phase A outcome copy: hero, quiet moment, 0.65/day and 30-day framing',()=>{
 const fr=read('index.html');
 assert.match(fr,/Faites revenir vos clients, sans carte en papier à perdre/);
 assert.match(fr,/Un mardi calme/);
 assert.match(fr,/environ 0,65&nbsp;€ par jour/);
 assert.match(fr,/30 jours d’essai gratuit, sans carte bancaire, le temps de voir vos vrais clients/);
 const en=read('en/index.html');
 assert.match(en,/Bring your customers back, with no paper card to lose/);
 assert.match(en,/A quiet Tuesday\? Let your regulars know/);
 assert.match(en,/about €0\.65 a day/);
 assert.match(en,/30-day free trial, no card required, time to see your real customers/);
 // No invented proof and no employee-PIN promise on either homepage.
 for(const html of [fr,en]){
   assert.doesNotMatch(html,/code PIN|PIN mode|employés peuvent tamponner|employees can stamp/i);
 }
});

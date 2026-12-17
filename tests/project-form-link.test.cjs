'use strict';
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
function load(){
 const win={document:{documentElement:{lang:'fr'},addEventListener(){},getElementById(){return null;},createElement(){return {};}},location:{},navigator:{}};
 win.window=win;vm.runInNewContext(read('admin/project-form-link.js'),win);return win.DzoftProjectFormLink;
}
test('project form link: right page, details after #, only valid ones',()=>{
 const f=load();
 assert.strictEqual(f.link({prenom:'Marc Dupont',lang:'fr',type:'pwa',email:'marc@exemple.fr',tel:'+33 6 12 34 56 78'}),
  'https://rdzoagbe.github.io/dzoft/devis.html#prenom=Marc&type=pwa&email=marc@exemple.fr&tel=%2B33612345678');
 assert.strictEqual(f.link({lang:'en',type:'x',email:'nope',tel:'12'}),'https://rdzoagbe.github.io/dzoft/en/quote.html');
 assert.match(f.message({prenom:'Ana',lang:'en'}),/^Hello Ana,\n[\s\S]*en\/quote\.html#prenom=Ana\n[\s\S]*Roland — DZOFT$/);
 assert.match(f.message({lang:'fr'}),/^Bonjour,\nMerci pour votre intérêt ! Pour préparer votre devis/);
 assert.doesNotMatch(f.message({lang:'fr'}),/facture|paiement|prix/i);
});
test('dashboard has the button, the script, and the quote pages read the link',()=>{
 const a=read('admin/index.html');
 assert.match(a,/id="sd-project-form"[^>]*>Envoyer le formulaire de projet</);
 assert.match(a,/<script src="project-form-link\.js\?v=\d+"><\/script>/);
 assert.match(read('devis.html'),/<script src="assets\/quote-prefill\.js\?v=\d+"><\/script>\n<\/body>/);
 assert.match(read('en/quote.html'),/<script src="\.\.\/assets\/quote-prefill\.js\?v=\d+"><\/script>\n<\/body>/);
 const p=read('assets/quote-prefill.js');
 assert.doesNotMatch(p,/innerHTML|fetch\(|RDsb|localStorage/);
 assert.match(p,/!el\.value/);
});

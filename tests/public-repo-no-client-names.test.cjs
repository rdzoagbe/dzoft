// The repository is public: no client or client-app name, and no figure from a client's quote (CLAUDE.md, 17 Nov 2026).
// Since 15 Dec 2026 each project's GitHub address lives in the database (quotes.github_repo), never in the code.
// Old applied migrations keep their text (history); nothing else may name the client's repository or project id.
const test=require('node:test'),assert=require('node:assert'),{execSync}=require('child_process'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..');
const files=execSync('git ls-files',{cwd:root,encoding:'utf8'}).split('\n').filter(f=>f&&!/\.(png|jpe?g|webp|ico|woff2?|pdf)$/i.test(f)&&f!=='tests/public-repo-no-client-names.test.cjs');
test('no client app name in the public repository',()=>{
 // Since 13 Dec 2026 (Roland's request, after the public release on both stores) the product is shown in « Réalisations » :
 // its name may appear on those showcase pages only. The terms the client signed allow it (reference clause, unless
 // refused in writing). Still never: the client's own name, anything from the quote, or the name anywhere else.
 const SHOWCASE=['index.html','en/index.html','realisations.html','en/realisations.html','projet-upzone.html','en/projet-upzone.html','sitemap.xml','CLAUDE.md','tests/upzone-showcase.test.cjs'];
 const hits=files.filter(f=>!SHOWCASE.includes(f)).filter(f=>{try{return /upzone/i.test(fs.readFileSync(path.join(root,f),'utf8'));}catch{return false;}});
 assert.deepStrictEqual(hits,[]);
});
test('the showcase pages never name the client',()=>{
 for(const f of ['index.html','en/index.html','realisations.html','en/realisations.html','projet-upzone.html','en/projet-upzone.html']){
  const s=fs.readFileSync(path.join(root,f),'utf8');
  assert.doesNotMatch(s,/rodney|andrade|projectrodney|prorod/i,f);
 }
});
test('no price from a client quote in the price-level help text',()=>{
 const js=fs.readFileSync(path.join(root,'assets/change-requests.js'),'utf8');
 assert.doesNotMatch(js,/y vaut 150|module is 150/);
});
test('no client GitHub address or project id outside the migration history',()=>{
 const forbidden=new RegExp(['project'+'rodney','\\bpro'+'rod\\b','c8a50cee'+'-3856'].join('|'),'i');
 const hits=files.filter(f=>!f.startsWith('supabase/migrations/')).filter(f=>{try{return forbidden.test(fs.readFileSync(path.join(root,f),'utf8'));}catch{return false;}});
 assert.deepStrictEqual(hits,[]);
});

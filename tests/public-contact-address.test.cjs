const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const files=execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).split('\n').filter(Boolean);
/* One public address since 28 Dec 2026: contact@dzoft.com. Archived terms keep the address they were signed with. */
test('every current public page shows contact@dzoft.com and no older address',()=>{
 const pages=files.filter(f=>/^(en\/)?[^/]+\.html$/.test(f)&&!/cgv-20/.test(f)).concat('espace/index.html');
 for(const f of pages)assert.doesNotMatch(read(f),/dzoft\.pro@outlook|roland\.dzoagbe@hotmail/,f);
 for(const f of ['index.html','en/index.html','cgv.html','en/cgv.html','confidentialite.html','devis.html','espace/index.html','assets/roland-dzoagbe.vcf','assets/invoice-pdf.js','assets/invoice-preview.js','assets/dzoft-documents.js','admin/devis.html','assets/carte-verso.svg'])
  assert.match(read(f),/contact@dzoft\.com/,f);
 assert.match(read('cgv-2026-12.html'),/dzoft\.pro@outlook\.com/);
});
test('no private mailbox in the business card, contact file or handover sheet',()=>{
 for(const f of files.filter(f=>/^assets\/.*\.(svg|vcf|js|pdf)$/.test(f)))assert.doesNotMatch(fs.readFileSync(path.join(root,f),'latin1'),/@gmail\.com|726f6c616e642e647a6f61676265|roland\.dzoagbe@/i,f);
});

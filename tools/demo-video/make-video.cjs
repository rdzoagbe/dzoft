// Renders fournil.html to assets/videos/demo-fournil.mp4 (25 fps, 1280×720, silent) and a poster image.
// Run from the repository root: NODE_PATH=/opt/node22/lib/node_modules node tools/demo-video/make-video.cjs
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
(async()=>{
 const root=path.resolve(__dirname,'../..'),frames=fs.mkdtempSync(path.join(require('os').tmpdir(),'dzoft-frames-'));
 const b=await chromium.launch(),p=await b.newPage({viewport:{width:1280,height:720}});
 await p.goto('file://'+path.join(__dirname,'fournil.html'));await p.evaluate(()=>document.fonts.ready);
 const fps=25,n=Math.round(await p.evaluate(()=>window.DURATION)*fps);
 for(let i=0;i<n;i++){await p.evaluate(t=>window.render(t),i/fps);await p.screenshot({path:path.join(frames,String(i).padStart(5,'0')+'.jpg'),type:'jpeg',quality:92});}
 await p.evaluate(()=>window.render(1.6));await p.screenshot({path:path.join(root,'assets/videos/demo-fournil-poster.jpg'),type:'jpeg',quality:82});
 await b.close();
 execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',path.join(frames,'%05d.jpg'),'-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart','-an',path.join(root,'assets/videos/demo-fournil.mp4')]);
 fs.rmSync(frames,{recursive:true,force:true});console.log('done',n,'frames');
})();

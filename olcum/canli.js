// Canlı site denetimi: salt okuma, misafir oturumu
const {chromium}=require('playwright');const fs=require('fs');
const B='https://bilnetoyun.com';fs.mkdirSync('cikti',{recursive:true});
const OYUN=['patidoku','tetris','hafiza-kartlari','boyama','lingo','labirent-dunyasi'];
(async()=>{
 const b=await chromium.launch();let kotu=0;
 for(const [ad,o] of [['masaustu',{viewport:{width:1366,height:768}}],['telefon',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}]]){
  const c=await b.newContext(o);const p=await c.newPage();let ag=[],hata=[];
  c.on('response',r=>{const u=new URL(r.url());if(u.host==='bilnetoyun.com')ag.push([u.pathname,r.status(),r.fromServiceWorker()]);});
  c.on('request',()=>{});
  p.on('pageerror',e=>hata.push('JS: '+e.message));p.on('console',m=>{if(m.type()==='error')hata.push('konsol: '+m.text().slice(0,200));});
  await p.goto(B+'/');await p.waitForTimeout(3000);
  const m=p.getByRole('button',{name:'Misafir Olarak Oyna'});if(await m.isVisible().catch(()=>false))await m.click();
  await p.waitForTimeout(3000);
  await p.evaluate(()=>document.querySelectorAll('img').forEach(i=>i.loading='eager'));await p.waitForTimeout(3000);
  const res=await p.evaluate(()=>{const l=[...document.querySelectorAll('.game-card img, .card-icon img, .kart-gorsel img, .chip-icon, .zip-cip img')].filter((x,i,a)=>a.indexOf(x)===i);return{toplam:l.length,paketten:l.filter(i=>i.src.startsWith('data:')).length,bozuk:l.filter(i=>!i.complete||!i.naturalWidth).map(i=>i.dataset.yol||i.src.slice(0,80)),kilit:document.querySelectorAll('[aria-disabled=true],button[disabled]').length};});
  const grup={};ag.forEach(x=>{const k=x[0].split('/').slice(1,4).join('/').replace(/[^/]*$/,'')+'*'+(/\.[a-z0-9]+$/.exec(x[0])||['html'])[0];grup[k]=(grup[k]||0)+1;});
  console.log('ANA',ad,'istek',ag.length,'hatali',JSON.stringify(ag.filter(x=>x[1]>=400)),JSON.stringify(res),JSON.stringify(grup),'hata',JSON.stringify(hata));
  if(res.bozuk.length||ag.some(x=>x[1]>=400))kotu++;
  await p.screenshot({path:`cikti/ana-${ad}.png`});
  ag=[];hata=[];await p.goto('about:blank');await p.goto(B+'/');await p.waitForTimeout(5000);
  const dis=await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('bilnetoyun.com')&&r.transferSize>0).length);
  console.log('IKINCI',ad,'agdan',dis,'hata',JSON.stringify(hata));
  for(const g of OYUN){ag=[];hata=[];await p.goto(B+'/?oyun='+g);await p.waitForTimeout(9000);
   const f=p.frames().filter(f=>f!==p.mainFrame()&&f.url().includes('/games/')).map(f=>f.url().replace(B,'')).slice(0,1);
   console.log('OYUN',ad,g,'cerceve',f[0]||'-','url',p.url(),'hatali',JSON.stringify(ag.filter(x=>x[1]>=400)),'hata',JSON.stringify(hata.slice(0,4)));
   await p.screenshot({path:`cikti/${g}-${ad}.png`});}
  await c.close();}
 await b.close();process.exit(kotu?1:0);
})();

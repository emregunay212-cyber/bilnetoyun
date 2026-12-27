const {chromium}=require('playwright');const fs=require('fs');const sunucu=require('./sunucu');
const root=process.argv[2],out=process.argv[3];const vj=JSON.parse(fs.readFileSync(root+'/vercel.json'));
const port=8123,S=sunucu(root,vj,port),B='http://localhost:'+port;
const grup=l=>{const g={};for(const x of l){const k=x.p.endsWith('/')?'html':x.p.startsWith('/assets/images/')?x.p.split('/').slice(3,x.p.startsWith('/assets/images/oyun')?5:4).join('/'):(/\.[a-z0-9]+$/.exec(x.p)||['?'])[0];g[k]=(g[k]||0)+1;}return g;};
(async()=>{
  const b=await chromium.launch({args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost']});
  const yeni=async(o)=>{const c=await b.newContext(o||{viewport:{width:1366,height:768}});return c;};
  const say=async(f)=>{const n=S.log.length;await f();return S.log.slice(n);};
  const res={};
  // 1) ana sayfa
  for(const [ad,o] of [['masaustu',{viewport:{width:1366,height:768}}],['telefon',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:3}]]){
    const c=await yeni(o);let p=await c.newPage();
    const ilk=await say(async()=>{await p.goto(B+'/');await p.waitForTimeout(4000);});
    const kay=await say(async()=>{for(let i=0;i<30;i++){await p.mouse.wheel?.(0,500).catch(()=>{});await p.evaluate(()=>{const s=document.querySelector('#hub-screen')||document.scrollingElement;s.scrollBy(0,500);window.scrollBy(0,500);});await p.waitForTimeout(150);}});
    await p.close();p=await c.newPage();
    const iki=await say(async()=>{await p.goto(B+'/');await p.waitForTimeout(3000);});
    const yen=await say(async()=>{await p.reload();await p.waitForTimeout(3000);});
    res['hub-'+ad]={ilk:ilk.length,g:grup(ilk),kaydirma:kay.length,gk:grup(kay),ikinci:iki.length,gi:grup(iki),yenile:yen.length,gy:grup(yen),dort:[...ilk,...kay,...iki].filter(x=>x.s>=400).map(x=>x.u)};
    console.log('hub',ad,JSON.stringify(res['hub-'+ad]));
    await c.close();
  }
  // 2) her oyun: hub onbellekte, oyunu ac, 6 sn
  const G=JSON.parse(fs.readFileSync(root+'/data/games.json'));const [pi,pn]=(process.env.PARCA||'1/1').split('/').map(Number);const oyunlar=G.games.filter(g=>g.active!==false).filter((_,i)=>i%pn===pi-1);
  for(const g of oyunlar){
    const c=await yeni();const p=await c.newPage();
    try{
    await p.goto(B+'/');await p.waitForTimeout(1500);
    const a=await say(async()=>{await p.goto(B+'/?oyun='+g.slug);await p.waitForTimeout(7000);});
    const a2=await say(async()=>{await p.goto(B+'/?oyun='+g.slug);await p.waitForTimeout(5000);});
    const hub=0;res[g.slug]={ilk:a.length,ikinci:a2.length,g:grup(a),g2:grup(a2),dort:[...a,...a2].filter(x=>x.s>=400).map(x=>x.u)};
    console.log(g.slug,a.length,a2.length,JSON.stringify(res[g.slug].g2),res[g.slug].dort.slice(0,3).join(' '));
    }catch(e){console.log(g.slug,'HATA',e.message.split('\n')[0]);}
    await c.close();
  }
  fs.writeFileSync(out,JSON.stringify(res,null,1));fs.writeFileSync(out+'.log',JSON.stringify(S.log));
  await b.close();S.kapat();process.exit(0);
})();

// Vercel benzeri duragan sunucu: vercel.json basliklari, ETag, 304, trailingSlash
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
module.exports=function(root,vj,port){
  const kurallar=(vj.headers||[]).map(k=>({re:new RegExp('^'+k.source+'$'),has:k.has||[],h:k.headers}));
  const log=[];const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.glb':'model/gltf-binary','.wasm':'application/wasm'};
  const etags=new Map();
  const s=http.createServer((q,r)=>{
    const u=new URL(q.url,'http://x');let p=decodeURIComponent(u.pathname);
    const kayit=(d,cc)=>log.push({u:q.url,p,s:d,cc,ref:q.headers.referer||''});
    let f=path.join(root,p);
    if(fs.existsSync(f)&&fs.statSync(f).isDirectory()){ if(!p.endsWith('/')){r.writeHead(308,{Location:p+'/'+u.search});r.end();return kayit(308);} f=path.join(f,'index.html');}
    const h={'Cache-Control':'public, max-age=0, must-revalidate'};
    for(const k of kurallar){ if(k.re.test(p)&&k.has.every(x=>x.type==='query'&&u.searchParams.has(x.key)&&(!x.value||new RegExp('^'+x.value+'$').test(u.searchParams.get(x.key))))) for(const x of k.h) if(!/Security-Policy|Strict/.test(x.key)) h[x.key]=x.value; }
    if(!fs.existsSync(f)){r.writeHead(404,h);r.end('yok');return kayit(404);}
    let e=etags.get(f);const b=fs.readFileSync(f);if(!e){e='"'+crypto.createHash('md5').update(b).digest('hex')+'"';etags.set(f,e);}
    h.ETag=e;h['Content-Type']=mime[path.extname(f)]||'application/octet-stream';
    if(q.headers['if-none-match']===e){r.writeHead(304,h);r.end();return kayit(304,h['Cache-Control']);}
    r.writeHead(200,h);r.end(b);kayit(200,h['Cache-Control']);
  }).listen(port);
  return {log,kapat:()=>s.close()};
};

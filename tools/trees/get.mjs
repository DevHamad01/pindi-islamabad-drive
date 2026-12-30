// usage: node get.mjs listFile  -> downloads Poly Haven CC0 textures/bins named in the wanted list
import fs from 'fs';import path from 'path';
const raw=path.join(import.meta.dirname,'raw');const want=process.argv.slice(2);
await Promise.all(want.map(async w=>{const [a,re]=w.split('=');const j=JSON.parse(fs.readFileSync(`${raw}/${a}.json`));const all={};const scan=(o,p)=>{for(const k in o){const v=o[k];if(v&&typeof v==='object'){if(v.url)all[v.url.split('/').pop()]=v;scan(v,p+'/'+k);}}};scan(j,'');fs.mkdirSync(`${raw}/${a}`,{recursive:true});
 for(const n in all)if(new RegExp(re).test(n)){const f=`${raw}/${a}/${n}`;if(fs.existsSync(f)&&fs.statSync(f).size===all[n].size)continue;const r=await fetch(all[n].url,{headers:{'User-Agent':'asset-fetch/1.0'}});fs.writeFileSync(f,Buffer.from(await r.arrayBuffer()));console.log(n,(all[n].size/1e6).toFixed(1));}}));

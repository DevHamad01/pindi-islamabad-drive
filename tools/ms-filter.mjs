// Cuts the Microsoft building footprints down to the map area
import fs from 'fs';import zlib from 'zlib';import rl from 'readline';
const q=process.argv[2];const out=[];let n=0;
const r=rl.createInterface({input:fs.createReadStream(new URL(`raw/ms-${q}.csv.gz`,import.meta.url)).pipe(zlib.createGunzip()),crlfDelay:Infinity});
for await(const l of r){const i=l.indexOf('[[[');if(i<0)continue;const lon=parseFloat(l.slice(i+3,i+16));if(lon<72.9||lon>73.19)continue;const c=l.indexOf(',',i);const lat=parseFloat(l.slice(c+1,c+14));if(lat<33.48||lat>33.79)continue;
 const g=JSON.parse(l).geometry.coordinates[0];out.push(g.slice(0,-1).flatMap(p=>[Math.round(p[0]*1e7),Math.round(p[1]*1e7)]));n++}
fs.writeFileSync(new URL(`raw/msf-${q}.json`,import.meta.url),JSON.stringify(out));console.log(q,n);

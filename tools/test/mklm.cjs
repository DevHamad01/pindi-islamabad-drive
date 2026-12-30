// landmarks seen from the nearest street, and one view from above
const m=JSON.parse(require('fs').readFileSync('public/world/meta.json'));const A=process.argv.slice(2);const o=[];
for(const l of m.landmarks){if(A.length&&!A.includes(l.id))continue;const r=(l.r??40);o.push({n:l.id+'-a',id:l.id,v:null,hour:10,wait:6000,js:`const g=window.__g,y=g.w.h.at(${l.x},${l.z});g.set({fly:[${l.x}+${r}*.9+45,y+32,${l.z}+${r}*.9+50,${l.x},y+4,${l.z}]})`});}
require('fs').writeFileSync('tools/test/lm.json',JSON.stringify(o));

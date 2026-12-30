// downloads CC0 PBR sets from Poly Haven: node tools/tex/get.mjs [thumb] id...
import fs from 'fs'; const a = process.argv.slice(2), thumb = a[0] === 'thumb'; if (thumb) a.shift(); const H = { headers: { 'user-agent': 'asset-fetch/1.0' } }, D = new URL('./raw/', import.meta.url);
const save = async (u, f) => { const p = new URL(f, D); if (fs.existsSync(p)) return; const r = await fetch(u, H); if (!r.ok) throw new Error(r.status + ' ' + u); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer())); };
await Promise.all(a.map(async id => { try { if (thumb) return await save(`https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?width=256&height=256`, id + '_t.png');
  const j = await (await fetch('https://api.polyhaven.com/files/' + id, H)).json(); for (const [k, s] of [['Diffuse', 'd'], ['nor_gl', 'n'], ['Rough', 'r'], ['AO', 'a']]) { const q = j[k]?.['1k']?.jpg; if (q) await save(q.url, `${id}_${s}.jpg`); else console.log(id, 'no', k); } } catch (e) { console.log(id, e.message); } }));

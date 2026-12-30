// connected leaf sprites in an alpha map: [{x0,y0,x1,y1,n,lab}]
import sharp from 'sharp';
export async function load(dir, diff, alpha) {
  const N = 1024, a = await sharp(`${dir}/${alpha}`).resize(N, N).greyscale().raw().toBuffer(), d = await sharp(`${dir}/${diff}`).resize(N, N).removeAlpha().raw().toBuffer();
  const lab = new Int32Array(N * N), out = []; const st = new Int32Array(N * N);
  for (let i = 0; i < N * N; i++) { if (lab[i] || a[i] < 90) continue; const id = out.length + 1, b = { x0: 9e9, y0: 9e9, x1: 0, y1: 0, n: 0, id }; let sp = 0; st[sp++] = i; lab[i] = id; while (sp) { const k = st[--sp], x = k % N, y = (k / N) | 0; b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const q = Y * N + X; if (!lab[q] && a[q] >= 90) { lab[q] = id; st[sp++] = q; } } } out.push(b); }
  return { a, d, lab, N, comps: out.filter(c => c.n > 500).sort((p, q) => q.n - p.n) };
}
if (process.argv[2]) { // contact sheet with ids
  const sets = process.argv.slice(3), tiles = []; const W = 480;
  for (const s of sets) { const [dir, di, al] = s.split(','), L = await load('raw/' + dir, di, al); const rgb = Buffer.alloc(L.N * L.N * 3, 60); const big = new Set(L.comps.map(c => c.id)); for (let i = 0; i < L.N * L.N; i++) if (big.has(L.lab[i])) for (let k = 0; k < 3; k++) rgb[i * 3 + k] = L.d[i * 3 + k]; const svg = `<svg width="1024" height="1024">${L.comps.map(c => `<rect x="${c.x0}" y="${c.y0}" width="${c.x1 - c.x0}" height="${c.y1 - c.y0}" fill="none" stroke="red"/><text x="${c.x0}" y="${c.y0 + 30}" font-size="34" fill="yellow">${c.id}</text>`).join('')}</svg>`; tiles.push(await sharp(await sharp(rgb, { raw: { width: 1024, height: 1024, channels: 3 } }).composite([{ input: Buffer.from(svg) }]).png().toBuffer()).resize(W, W).toBuffer()); }
  await sharp({ create: { width: W * 4, height: W * Math.ceil(tiles.length / 4), channels: 3, background: '#000' } }).composite(tiles.map((input, i) => ({ input, left: (i % 4) * W, top: ((i / 4) | 0) * W }))).png().toFile(process.argv[2]);
}

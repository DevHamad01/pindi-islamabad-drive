// Paints the facade texture array: each layer is one bay wide and one floor high
import * as THREE from 'three';
import { FEAT, LAYERS, rng, SHOPK } from './common';
const S = 512;
type C = CanvasRenderingContext2D;
const SHOPS: [string, string, string, string, string][] = [ // english, urdu, board, text, kind
  ['AL-MADINA GENERAL STORE', 'المدینہ جنرل سٹور', '#0b6b3a', '#fff', 'open'], ['RAWAL PHARMACY', 'راول فارمیسی', '#f4f4f0', '#0a7d3b', 'glass'],
  ['QUETTA CAFE', 'کوئٹہ ہوٹل', '#a81e1e', '#ffe9a8', 'open'], ['KHAN MOBILE CENTRE', 'خان موبائل سنٹر', '#14438f', '#fff', 'glass'],
  ['BISMILLAH SWEETS', 'بسم اللہ سویٹس اینڈ بیکرز', '#d8a012', '#5d1010', 'glass'], ['SHAHEEN TAILORS', 'شاہین ٹیلرز', '#26262a', '#f3d98b', 'open'],
  ['POTHOHAR CLOTH HOUSE', 'پوٹھوہار کلاتھ ہاؤس', '#7a1650', '#fff', 'cloth'], ['AWAN AUTOS', 'اعوان آٹوز سپیئر پارٹس', '#e6b400', '#111', 'open'],
  ['MARGALLA ELECTRONICS', 'مارگلہ الیکٹرونکس', '#0e2a5c', '#fff', 'glass'], ['', '', '#8a9096', '#fff', 'shut'],
  ['PINDI TIKKA HOUSE', 'پنڈی تکہ ہاؤس', '#c43a12', '#fff', 'open'], ['CITY BOOK DEPOT', 'سٹی بک ڈپو', '#205e63', '#fff', 'glass'],
  ['', '', '#3f6f9c', '#fff', 'shut'], ['MADNI FRUIT & VEGETABLES', 'مدنی فروٹ شاپ', '#1f8a35', '#fff', 'fruit'],
];
let shopImg: Record<string, HTMLImageElement> = {};
export async function loadShops(base: string) { await Promise.all([...new Set(SHOPK)].filter(k => k !== 'shut').map(k => new Promise<void>(ok => { const i = new Image(); i.onload = () => { shopImg[k] = i; ok(); }; i.onerror = () => ok(); i.src = `${base}tex/shop/${k}.webp`; }))); }
// col = colour + mask (white wall takes the building's tint and plaster, grey = glass, black = own colour)
// nor = normal x, y, roughness, depth behind the wall (0..2.2 m)
export function facadeArray(aniso: number, srf: HTMLImageElement[]) {
  const col = new Uint8Array(S * S * 4 * LAYERS), nor = new Uint8Array(S * S * 4 * LAYERS), mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true })!; };
  const g = mk(), m = mk(), hh = mk(); let R = rng(1); type K = 0 | 1 | 2;
  const pat = (i: number, sc: number) => { const p = g.createPattern(srf[i], 'repeat')!; p.setTransform(new DOMMatrix().scale(sc)); return p; }, wood = pat(15, .3), shut = pat(13, .36), plas = pat(5, .5), conc = pat(2, .4);
  const mm = (k: K, d: number, ro: number) => `rgb(${k === 2 ? 255 : k === 1 ? 128 : 0},${Math.round(d / 2.2 * 255)},${Math.round(ro * 255)})`;
  const rc = (x: number, y: number, w: number, h: number, c: string | CanvasPattern, k: K = 0, ht = k === 2 ? 120 : k === 1 ? 60 : 150, d = 0, ro = k === 2 ? .9 : .65) => { g.fillStyle = c; g.fillRect(x, y, w, h); m.fillStyle = mm(k, d, ro); m.fillRect(x, y, w, h); hh.fillStyle = `rgb(${ht},${ht},${ht})`; hh.fillRect(x, y, w, h); };
  const over = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const shade = (x: number, y: number, w: number, h: number, a: number, n = 10, up = false) => { for (let i = 0; i < n; i++) over(x, up ? y + h * i / n : y, w, h * (n - i) / n, `rgba(20,16,12,${a / n})`); };
  const wall = (v = 150) => { rc(0, 0, S, S, `rgb(${v},${v},${v})`, 2); };
  const slab = () => { rc(0, S - 20, S, 20, '#9c9c9c', 2, 150); over(0, S - 1, S, 1, 'rgba(0,0,0,.4)'); };
  const stain = (x: number, y: number, w: number, l: number) => { for (let i = 0; i < 9; i++) { const q = x + R() * w; over(q, y, 2 + R() * 9, l * (.3 + R() * .7), 'rgba(40,34,26,.10)'); } };
  const win = (x: number, y: number, w: number, h: number, o: { frame?: string | CanvasPattern; panes?: number; curtain?: string; bars?: boolean } = {}) => {
    const f = o.frame ?? wood; rc(x - 9, y - 9, w + 18, h + 18, f, 0, 165); rc(x, y, w, h, '#20282c', 1, 90, .16, .08); shade(x, y, w, h * .6, .5); 
    if (o.curtain) { for (const [a, b] of [[0, .3], [.72, .28]]) { over(x + w * a, y, w * b, h, o.curtain); for (let i = 0; i < 6; i++) over(x + w * (a + b * i / 6), y, 3, h, 'rgba(0,0,0,.22)'); } } else if (R() < .5) over(x, y + h * .55, w, h * .45, 'rgba(120,110,95,.25)');
    const p = o.panes ?? 2; for (let i = 1; i < p; i++) rc(x + w * i / p - 5, y, 10, h, f, 0, 150); rc(x, y + h * .28, w, 6, f, 0, 150); over(x, y, w, 7, 'rgba(0,0,0,.45)'); over(x, y, 5, h, 'rgba(0,0,0,.35)'); stain(x - 6, y + h + 10, w + 12, 70);
    if (o.bars) for (let i = 0; i <= 7; i++) over(x + w * i / 7 - 1, y, 2, h, 'rgba(10,10,10,.5)');
  };
  const door = (x: number, y: number, w: number, h: number, c: string) => { rc(x - 12, y - 12, w + 24, h + 12, wood, 0, 165); rc(x, y, w, h, wood, 0, 110, .1); g.globalCompositeOperation = 'multiply'; over(x, y, w, h, c); g.globalCompositeOperation = 'source-over'; for (const i of [0, 1]) for (const j of [0, 1, 2]) { const X = x + 10 + i * w / 2, Y = y + 14 + j * h / 3, W = w / 2 - 20, H = h / 3 - 24; hh.fillStyle = '#8c8c8c'; hh.fillRect(X, Y, W, H); hh.fillStyle = '#5a5a5a'; hh.fillRect(X + 5, Y + 5, W - 10, H - 10); over(X, Y, W, 3, 'rgba(0,0,0,.5)'); over(X, Y + H - 2, W, 2, 'rgba(255,240,210,.18)'); } over(x + w / 2 - 1, y, 3, h, 'rgba(0,0,0,.6)'); g.fillStyle = '#a98a45'; g.fillRect(x + w / 2 + 6, y + h * .5, 5, 22); shade(x, y, w, 60, .55); };
  const text = (s: string, x: number, y: number, w: number, px: number, c: string, f = '900', fam = 'Overpass, "Segoe UI", Tahoma, Arial') => { g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; do { g.font = `${f} ${px}px ${fam}`; px -= 2; } while (g.measureText(s).width > w && px > 10); g.fillText(s, x, y); };
  const dust = (x: number, y: number, w: number, h: number, a: number) => { for (let i = 0; i < w * h / 260; i++) over(x + R() * w, y + R() * h, 1 + R() * 7, 1 + R() * 3, R() < .6 ? `rgba(120,98,70,${a * R()})` : `rgba(20,16,12,${a * R()})`); };
  const shutter = (tint: string) => { rc(16, 150, 480, 362, shut, 0, 110, .1, .5); g.globalCompositeOperation = 'multiply'; over(16, 150, 480, 362, tint); g.globalCompositeOperation = 'source-over'; for (let k = 0; k < 26; k++) { hh.fillStyle = '#8a8a8a'; hh.fillRect(16, 150 + k * 14, 480, 8); over(16, 158 + k * 14, 480, 3, 'rgba(0,0,0,.35)'); over(16, 151 + k * 14, 480, 2, 'rgba(255,255,255,.10)'); } dust(16, 150, 480, 362, .3); shade(16, 150, 480, 50, .6); shade(16, 440, 480, 72, .001); over(16, 490, 480, 22, 'rgba(60,46,30,.4)'); rc(236, 468, 40, 12, '#17181a', 0, 200); };
  const F = (l: number) => (FEAT[l] ?? []).filter(f => 'wg'.includes(f[0]));
  const paint = (l: number) => {
    const wins = (o: (i: number) => object = () => ({})) => F(l).forEach((f, i) => win(f[1], f[2], f[3], f[4], { bars: f[0] === 'g', ...o(i) }));
    if (l < 6) { wall(); slab(); if (l === 2) door(190, 120, 130, 372, '#a88a70'); if (l === 4) { rc(0, 90, S, 62, '#8a4a34', 0, 150); for (let k = 0; k < 16; k++) for (let j = 0; j < 3; j++) { over(k * 32 + (j % 2) * 16, 90 + j * 21, 2, 21, '#c9b8a4'); over(0, 90 + j * 21, S, 2, '#c9b8a4'); } } wins(i => l === 1 && !i ? { curtain: 'rgba(120,80,58,.75)' } : l === 5 ? { curtain: 'rgba(150,138,120,.6)', panes: 1 } : l === 3 ? { frame: '#8f9290' } : l === 0 ? { panes: 3 } : {}); }
    else if (l < 9) { wall(146); slab(); if (l === 6) door(170, 150, 160, 362, '#9a7050'); wins(() => ({ panes: 3 })); if (l === 8) { shutterGate(); } }
    else if (l < 12) { const i = l - 9; wall(144); slab(); door(60, 130, 104, 382, ['#b08a68', '#7d93a4', '#a86a58'][i]); wins(() => ({ panes: 2 })); }
    else if (l < 15) { const i = l - 12; rc(0, 0, S, S, '#1b2a31', 1, 90, .05, .06); for (let k = 0; k < 14; k++) over(R() * S, 0, 20 + R() * 90, S, 'rgba(150,175,185,.05)');
      if (i === 0) { for (let k = 0; k <= 4; k++) rc(k * 128 - 5, 0, 10, S, '#7c8488', 0, 190, 0, .35); rc(0, S - 100, S, 100, '#a4a4a4', 2, 150); rc(0, S - 104, S, 6, '#5d6568', 0, 180, 0, .4); } if (i === 1) { for (let k = 0; k <= 3; k++) rc(k * 170 - 4, 0, 8, S, '#15191c', 0, 170, 0, .4); rc(0, S - 44, S, 44, '#1a262c', 0, 120, 0, .3); rc(0, 250, S, 6, '#15191c', 0, 170, 0, .4); } if (i === 2) { rc(0, 0, S, 90, '#a4a4a4', 2, 160); rc(0, S - 90, S, 90, '#9c9c9c', 2, 160); rc(0, 0, 60, S, '#a8a8a8', 2, 180); rc(256, 90, 8, 332, '#4c555a', 0, 170, 0, .4); } }
    else if (l < 29) { // shops: rendered interior, flex board
      const [en, ur, bc, tc] = SHOPS[l - 15], kind = SHOPK[l - 15]; wall(140); rc(0, 0, S, 20, '#8f8c86', 2, 150);
      if (kind === 'shut') { shutter(l === 24 ? '#c9c4b8' : '#7f9fb8'); rc(0, 28, S, 116, '#a5a29b', 2, 122); text('TO LET', 150, 86, 200, 40, 'rgba(110,26,22,.8)'); text('کرایہ کیلئے خالی ہے', 360, 86, 250, 34, 'rgba(110,26,22,.8)', '700'); }
      else { rc(16, 150, 480, 362, '#3a3024', 1, 60, 1.35, .7); const im = shopImg[kind]; if (im) g.drawImage(im, 16, 150, 480, 362); shade(16, 150, 480, 70, .5); rc(8, 146, 10, 366, '#5a5c5e', 0, 170, 0, .45); rc(494, 146, 10, 366, '#5a5c5e', 0, 170, 0, .45);
        rc(3, 26, S - 6, 118, '#2a2b2d', 0, 200, 0, .4); rc(8, 31, S - 16, 108, bc, 0, 190, 0, .42); over(8, 31, S - 16, 24, 'rgba(255,255,255,.07)'); over(8, 108, S - 16, 31, 'rgba(0,0,0,.22)'); text(ur, 256, 70, 460, 48, tc, '700', '"Noto Nastaliq Urdu", "Segoe UI", Tahoma'); text(en, 256, 124, 440, 23, tc); dust(8, 31, S - 16, 108, .16); stain(8, 31, S - 16, 100); } }
    else if (l < 33) { wall(140); slab(); const w = ['#a98058', '#6fa394', '#c09a68', '#7f97b8'][l - 29]; if (l === 29) { rc(70, 90, 372, 330, '#120d09', 1, 60, .5, .6); } else wins(() => ({ panes: 2 })); if (l === 30) for (const x of [70, 290]) for (const o of [4, 78]) { rc(x + o, 124, 68, 272, wood, 0, 190); g.globalCompositeOperation = 'multiply'; over(x + o, 124, 68, 272, w); g.globalCompositeOperation = 'source-over'; for (let k = 0; k < 20; k++) { over(x + o + 6, 132 + k * 13, 56, 4, 'rgba(0,0,0,.45)'); hh.fillStyle = '#777'; hh.fillRect(x + o + 6, 132 + k * 13, 56, 4); } } }
    else if (l < 35) { wall(136); if (l === 33) door(150, 130, 210, 382, '#8fa07c'); else { rc(40, 130, 432, 382, shut, 0, 120, .08, .5); for (let k = 0; k < 27; k++) { over(40, 138 + k * 14, 432, 3, 'rgba(0,0,0,.35)'); hh.fillStyle = '#999'; hh.fillRect(40, 131 + k * 14, 432, 7); } dust(40, 130, 432, 382, .3); } }
    else if (l < 37) { wall(152); slab(); if (l === 35) wins(() => ({ frame: '#7d8a80' })); else { rc(40, 60, 432, 420, '#2c2925', 1, 60, .5, .6); rc(40, 60, 24, 420, '#a8a8a8', 2, 180); rc(448, 60, 24, 420, '#a8a8a8', 2, 180); rc(40, 370, 432, 110, '#a0a0a0', 2, 180); } }
    else if (l === 37) { wall(156); slab(); for (const [q, c] of [[g, '#1c3634'], [m, mm(1, .2, .1)], [hh, '#444']] as const) { q.fillStyle = c; q.beginPath(); q.moveTo(150, 430); q.lineTo(150, 220); q.quadraticCurveTo(158, 130, 256, 80); q.quadraticCurveTo(354, 130, 362, 220); q.lineTo(362, 430); q.fill(); } g.strokeStyle = '#a98a48'; g.lineWidth = 8; g.beginPath(); g.moveTo(150, 430); g.lineTo(150, 220); g.quadraticCurveTo(158, 130, 256, 80); g.quadraticCurveTo(354, 130, 362, 220); g.lineTo(362, 430); g.stroke(); rc(251, 100, 9, 330, '#b9b5a8'); rc(150, 260, 212, 7, '#b9b5a8'); rc(0, 20, S, 26, '#2a6470', 0, 130, 0, .3); for (let k = 0; k < 16; k++) rc(k * 32 + 8, 26, 14, 14, '#b9a566', 0, 130, 0, .3); }
    else if (l === 38) { rc(0, 0, S, S, '#949494', 2); for (let x = 0; x < S; x += 16) { over(x, 0, 6, S, 'rgba(0,0,0,.22)'); hh.fillStyle = '#b0b0b0'; hh.fillRect(x + 6, 0, 8, S); } }
    else { wall(146); wins(() => ({ panes: 1, frame: '#6d6f70' })); if (l === 40 && R() < 2) stain(40, 0, 420, 300); }
  };
  const shutterGate = () => { rc(56, 106, 400, 406, wood, 0, 165); rc(66, 116, 380, 396, '#4a4640', 0, 120, .06, .55); for (let k = 0; k < 6; k++) { rc(66 + k * 64, 116, 5, 396, '#2c2a26', 0, 190, .06); } rc(66, 300, 380, 8, '#2c2a26', 0, 190, .06); dust(66, 116, 380, 396, .25); };
  void plas; void conc;
  for (let l = 0; l < LAYERS; l++) { R = rng(l * 77 + 5); for (const q of [g, m, hh]) q.clearRect(0, 0, S, S); paint(l); const a = g.getImageData(0, 0, S, S).data, b = m.getImageData(0, 0, S, S).data, h = hh.getImageData(0, 0, S, S).data; let o = l * S * S * 4;
    const H = (x: number, y: number) => { const k = (Math.max(0, Math.min(S - 1, y)) * S + Math.max(0, Math.min(S - 1, x))) * 4; return h[k] + a[k + 1] * .09; };
    for (let y = S - 1; y >= 0; y--) for (let x = 0; x < S; x++, o += 4) { const k = (y * S + x) * 4; col[o] = a[k]; col[o + 1] = a[k + 1]; col[o + 2] = a[k + 2]; col[o + 3] = b[k]; const nx = Math.max(-1, Math.min(1, (H(x - 1, y) - H(x + 1, y)) * .016)), ny = Math.max(-1, Math.min(1, (H(x, y + 1) - H(x, y - 1)) * .016)); nor[o] = 127.5 + nx * 127; nor[o + 1] = 127.5 + ny * 127; nor[o + 2] = b[k + 2]; nor[o + 3] = b[k + 1]; } }
  const tx = (d: Uint8Array, srgb: boolean) => { const t = new THREE.DataArrayTexture(d, S, S, LAYERS); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null as any; }; return t; };
  return { col: tx(col, true), nor: tx(nor, false) };
}
export function noiseTex() { // tileable value noise
  const N = 256, d = new Uint8Array(N * N * 4), R = rng(9), L = (n: number) => { const g = Array.from({ length: n * n }, () => R()); return (x: number, y: number) => { const u = x / N * n, v = y / N * n, i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, s = f * f * (3 - 2 * f), t = h * h * (3 - 2 * h), q = (a: number, b: number) => g[(b % n) * n + a % n]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; }, o = [L(8), L(24), L(64), L(128)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = o[0](x, y), b = o[1](x, y), c = o[2](x, y), e = o[3](x, y), k = (y * N + x) * 4; d[k] = (a * .5 + b * .3 + c * .2) * 255; d[k + 1] = (c * .5 + e * .5) * 255; d[k + 2] = b * 255; d[k + 3] = R() * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

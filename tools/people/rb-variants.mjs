// Who is on the street: which Rocketbox body, whose head, what skin, which cloth takes a colour.
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TINT = 1; const sat = (r, g, b) => (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(r, g, b, 1), lum = (r, g, b) => r * .3 + g * .59 + b * .11;
const MED = [178, 126, 94], TAN = [160, 110, 80], FAIR = [196, 146, 114], DARK = [138, 92, 66];
// Adult_15: shalwar kameez, off-white. legs are the two upper corners of the texture
const legs = (x, y) => (x < .33 || x > .665) && y < .455;
const SK = { av: 'Male_Adult_15', outfit: 'shalwar', bodyMask: (x, y, r, g, b) => { const w = ss(.3, .2, sat(r, g, b)) * ss(35, 70, lum(r, g, b)); return y > .84 && (x < .25 || x > .75) ? null : y > .7 && !(x > .3 && x < .7) && (x > .2 && x < .8) && w < .9 ? null : w > .02 ? [1, w] : null; }, bots: 'same', tops: ['f1eee6', 'e4dfd2', 'a9b7c4', '5d6a62', '8b7b62', '3a3f46', 'c5b28d', '6f7f98', '6b5a4a', '2f3b4c'] };
const waist = { kind: 2, t: p => .014 + .008 * ss(1.15, .95, p[1]), f: p => { const [x, y, z] = p, ax = Math.abs(x), arm = .196 - ax - Math.max(0, 1.36 - y) * .1, hem = y - (.92 - .035 * ss(.14, 0, ax) * (z > 0 ? 1 : 0)), neck = y > 1.4 ? Math.hypot(x, z + .02) - .082 : 1, v = z > 0 ? ax + .001 - .088 * ss(1.27, 1.47, y) - .02 * ss(1, .92, y) : 1; return Math.min(arm, hem, neck, v); } };
// shirt and trousers: the usual layout of the male bodies
const hands = (x, y) => y > .775 && (x < .262 || x > .738), shoes = (x, y) => y > .69 && ((x > .19 && x < .31) || (x > .69 && x < .81));
const PM = (o = {}) => (x, y, r, g, b) => { if (hands(x, y) && y > (o.cuff ?? .83)) return null; const skin = ss(.3, .42, sat(r, g, b)) * ss(80, 120, r) * ss(1.1, 1.2, r / Math.max(g, 1)) * (o.warm ? 0 : 1), leg = (x < (o.lx ?? .33) || x > 1 - (o.lx ?? .33)) && y < (o.ly ?? .455) && y > (o.belt ?? .02); if (shoes(x, y) && !(b > r * 1.05 && lum(r, g, b) > 45) && !(sat(r, g, b) < .2 && lum(r, g, b) > 80)) return null; if (hands(x, y) && skin > .3) return null; const w = 1 - ((x < .3 || x > .7) && y > .6 ? skin : 0); if (leg) return o.bot === 0 ? null : [2, w]; if ((x < .28 || x > .72) && y < .4) return null; return o.top === 0 ? null : [1, w]; };
const PZ2 = (a, b) => (x, y) => (x < a || x > 1 - a) && y < b ? 2 : 1, PZ = (x, y) => legs(x, y) ? 2 : 1, PANT = { sex: 'male', outfit: 'pant', bodyMask: PM(), bodyZone: PZ };
const SHIRT = ['e9ecef', '9fb4c9', '4f6d8f', '7d8a72', 'b3a184', '5a3c44', '30353c', 'c9d3dc'], TROU = ['3a3e46', '6f6250', '2b303b', '55524c', '23252a'], JEAN = ['4a617f', '35435a', '6f86a3', '2b2f38'];
const DRESS = ['a8324a', '2f7a78', 'c98f35', '5b3a80', 'd8aeb8', '24446b', '3f7a46', 'b5532f', 'e2d3bd', '6d8fb0'], DUP = ['efe9df', '2b2f3a', '8c6d8f', 'd9c08f', '7c2f3d', 'c9b8a8'];
const FB = (x, y, r, g, b) => (y < .29 && (x < .3 || x > .7)) ? null : [1, ss(14, 26, lum(r, g, b))];
// printed lawn: small flowers in two tones, placed on a jittered grid
const rnd = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
const print = (sc, amt) => (k, x, y, p, m) => { if (k !== 'body' || m < .5) return; const X = x * sc, Y = y * sc, i = Math.floor(X), j = Math.floor(Y); let v = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const cx = i + a + .5 + (rnd(i + a, j + b, 1) - .5) * .5, cy = j + b + .5 + (rnd(i + a, j + b, 2) - .5) * .5, dx = X - cx, dy = Y - cy, d = Math.hypot(dx, dy), an = Math.atan2(dy, dx) + rnd(i + a, j + b, 3) * 6; const R = .27 * (.62 + .38 * Math.cos(an * 5)) + .05; v = Math.max(v, ss(R + .04, R - .02, d) * (d < .07 ? -1.2 : 1), d < .075 ? 0 : 0); if (d < .07) v = -.6; } return p.map(c => cl(c * (1 - amt * v), 0, 255)); };
const SCARF = (x, y, r, g, b) => Math.hypot((x - .5) / .27, (y - .36) / .27) > 1.02 && !(y > .58 && x < .4) ? [2, ss(.2, .1, sat(r, g, b)) * ss(40, 80, lum(r, g, b))] : null;
export const VAR = [
  { id: 'sk1', ...SK, sex: 'male', head: 'Business_Male_06', tone: MED, hair: .8, pindi: 15, isb: 8 },
  { id: 'sk2', ...SK, sex: 'male', tone: MED, pindi: 12, isb: 6 },
  { id: 'sk3', ...SK, sex: 'male', head: 'Police_Male_07', tone: DARK, hair: .8, pindi: 11, isb: 5 },
  { id: 'waist', ...SK, sex: 'male', head: 'Business_Male_05', tone: TAN, hair: .7, shell: [waist], t0: 8600, outfit: 'waistcoat', tops: ['f3f1ea', 'e6e0d2', 'b9c3cc', '8d99a5', 'cdbb98'], bots: ['23252a', '3b2f28', '2c3440', '4a4438'], pindi: 8, isb: 5 },
  { id: 'elder', ...SK, sex: 'male', head: 'Male_Adult_05', tone: MED, hair: l => [l * 1.25 + 30, l * 1.22 + 30, l * 1.2 + 30], shell: [waist], t0: 8600, tops: ['f1eee6', 'e4dfd2', 'c5b28d', 'a9b7c4', '9a9184'], bots: ['4a4438', '5b4a3a', '3a3f46', '6b6250'], pindi: 8, isb: 5 },
  { id: 'pant1', ...PANT, av: 'Male_Adult_08', tone: FAIR, hair: .5, bodyMask: PM({ lx: .285, ly: .452 }), bodyZone: PZ2(.285, .452), tops: SHIRT, bots: TROU, pindi: 7, isb: 11 },
  { id: 'pant2', ...PANT, av: 'Male_Adult_14', tone: TAN, hair: .4, bodyMask: PM({ belt: .03, lx: .285, ly: .455 }), bodyZone: PZ2(.285, .43), tops: SHIRT, bots: TROU, pindi: 5, isb: 8 },
  { id: 'pant3', ...PANT, av: 'Business_Male_06', head: 'Medical_Male_01', tone: MED, tops: ['ffffff', 'dfe6ee', '9fb4c9', 'd9cfbf', '6f86a3'], bots: TROU, pindi: 5, isb: 10 },
  { id: 'pant4', ...PANT, av: 'Male_Adult_17', tone: MED, bodyMask: PM({ top: 0, belt: .04 }), bots: JEAN, pindi: 3, isb: 6 },
  { id: 'pant5', ...PANT, av: 'Male_Adult_20', tone: TAN, hair: .45, tops: ['4a3a34', '2f3338', '38465a', '5b5f66', '6b2f34', '4b5148'], bots: JEAN, pindi: 4, isb: 8 },
  { id: 'police', ...PANT, av: 'Police_Male_01', outfit: 'police', tone: TAN, bodyMask: PM({ belt: .03, lx: .31, ly: .405 }), bodyZone: PZ2(.31, .405), headMask: (x, y, r, g, b) => y > .54 && x > .33 && b > r * 1.08 ? [1, 1] : null, tops: ['8fb0cf'], bots: ['1f2738'],
    paint: (k, x, y, p, m) => k === 'body' && m > .5 && ((y > .49 && y < .56 && ((x > .1 && x < .19) || (x > .8 && x < .89)))) ? [214, 214, 214] : p, pindi: 1, isb: 2 },
  { id: 'dup', sex: 'female', outfit: 'woman', av: 'Female_Adult_06', tone: FAIR, handsTop: true, bodyMask: FB, headMask: SCARF, headZone: () => 2, opKind: 2, opMask: 1, tops: DRESS, bots: DUP, pindi: 7, isb: 7 },
  { id: 'dup2', sex: 'female', outfit: 'woman', av: 'Female_Adult_06', tone: MED, handsTop: true, bodyMask: FB, paint: print(30, .3), headMask: SCARF, opKind: 2, opMask: 1, headZone: () => 2, tops: DRESS, bots: DUP, pindi: 6, isb: 6 },
  { id: 'abaya', sex: 'female', outfit: 'woman', av: 'Female_Adult_10', tone: FAIR, handsTop: true, bodyMask: (x, y, r, g, b) => (y < .3 && (x < .32 || x > .68)) ? null : null, vary: [.92, 1.06], pindi: 6, isb: 4 },
  { id: 'woman', sex: 'female', outfit: 'woman', av: 'Female_Adult_09', head: 'Medical_Female_02', tone: FAIR, handsTop: true, bodyMask: (x, y, r, g, b) => (y < .29 && (x < .33 || x > .67)) ? null : (x < .31 || x > .69) && y > .52 ? [2, 1] : [1, ss(.05, .12, sat(r, g, b)) * ss(.46, .38, sat(r, g, b)) * ss(30, 45, lum(r, g, b)) * ss(160, 140, lum(r, g, b))], bodyZone: (x, y) => (x < .31 || x > .69) && y > .52 ? 2 : 1, hair: .7, tops: DRESS, bots: ['2b2f3a', 'efe9df', '3a3e46', '4a3a48'], pindi: 1, isb: 6 },
  { id: 'girl', sex: 'female', outfit: 'child', av: 'Female_Child_02', tone: MED, handsTop: true, bodyMask: FB, headMask: (x, y, r, g, b) => !(y > .58 && x < .36) ? [2, ss(1.8, 2.1, r / Math.max(g, 1))] : null, headZone: () => 2, tops: DRESS, bots: DUP, pindi: 3, isb: 2 },
  { id: 'boy', sex: 'male', outfit: 'child', av: 'Male_Child_01', tone: MED, hair: .6, bodyMask: () => null, pindi: 3, isb: 2 },
  { id: 'rider', ...PANT, av: 'Male_Adult_08', head: 'Police_Male_07', helmetOn: true, bodyMask: PM({ lx: .285, ly: .452 }), bodyZone: PZ2(.285, .452), tone: MED, tops: SHIRT, bots: TROU, outfit: 'rider' },
  { id: 'rider2', ...SK, sex: 'male', head: 'Police_Male_07', helmetOn: true, helmet: [120, 20, 24], tone: TAN, outfit: 'rider' },
];

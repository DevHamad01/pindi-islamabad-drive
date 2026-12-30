// Shared by the main thread and the chunk workers: map data formats and height lookup
import { sink } from './sink';
export interface Meta {
  mx: number; mz: number; lat0: number; lon0: number; ch: number; cx0: number; cx1: number; cz0: number; cz1: number;
  h: { x0: number; z0: number; s: number; w: number; h: number };
  names: string[]; places: [string, number, number, number][]; pois: [string, number, number, number][];
  landmarks: { id: string; name: string; area: string; ang?: number; r?: number; x: number; z: number }[]; fuels: [string, number, number][];
}
export const CLASS = { TRUNK: 0, PRIMARY: 1, SECONDARY: 2, TERTIARY: 3, STREET: 4, SERVICE: 5, GALI: 6, FOOT: 7, STEPS: 8, TRACK: 9, BUSWAY: 10 };
export interface Graph {
  nn: number; ne: number; node: Float32Array; ab: Int32Array; start: Uint32Array; pts: Float32Array;
  name: Uint16Array; cls: Uint8Array; w: Uint8Array; flags: Uint8Array; acc: Uint8Array; signal: Uint8Array;
}
export function parseGraph(b: ArrayBuffer): Graph {
  const [nn, ne, np] = new Uint32Array(b, 0, 3); let o = 12;
  const f = (n: number) => { const a = new Float32Array(b, o, n); o += n * 4; return a; }, u8 = (n: number) => { const a = new Uint8Array(b, o, n); o += n; return a; };
  const node = f(nn * 2), ab = new Int32Array(b, o, ne * 2); o += ne * 8;
  const start = new Uint32Array(b, o, ne + 1); o += (ne + 1) * 4;
  const pts = f(np * 3), name = new Uint16Array(b, o, ne); o += (ne + ne % 2) * 2;
  return sink({ nn, ne, node, ab, start, pts, name, cls: u8(ne), w: u8(ne), flags: u8(ne), acc: u8(ne), signal: u8(nn) });
}
export const F_ONE = 1, F_LINK = 2, F_MAIN = 16;
export const bridgeOf = (g: Graph, e: number) => (g.flags[e] >> 2) & 3;

export class Heights {
  constructor(public d: Int16Array, public m: Meta['h']) {}
  // same triangle split as the terrain mesh, so wheels sit exactly on it
  at(x: number, z: number) {
    const m = this.m; let u = (x - m.x0) / m.s, v = (z - m.z0) / m.s;
    u = Math.max(0, Math.min(m.w - 1.001, u)); v = Math.max(0, Math.min(m.h - 1.001, v));
    const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * m.w + i, d = this.d;
    const a = d[k], b = d[k + 1], c = d[k + m.w], e = d[k + m.w + 1];
    return (f + g < 1 ? a + (b - a) * f + (c - a) * g : e + (c - e) * (1 - f) + (b - e) * (1 - g)) * .05;
  }
}
export function rng(s: number) { s = (s * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const angDiff = (a: number, b: number) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
// facade texture layers: [first, count]
export const LAY = { HOUSE: [0, 6], HOUSE_G: [6, 3], FLAT: [9, 3], OFFICE: [12, 3], SHOP: [15, 14], OLD: [29, 4], OLD_G: [33, 2], INST: [35, 2], MOSQUE: [37, 1], SHED: [38, 1], PLAIN: [39, 2] } as const;
export const LAYERS = 41;
// things painted in a facade layer that also get real 3D parts near the camera: [kind, x, y, w, h] on a 512 grid, y down
// w window, g window with grill, a air conditioner, b balcony, j wooden jharokha, s shop opening, r shutter that is down
export type Feat = [string, number, number, number, number];
export const FEAT: Record<number, Feat[]> = {
  0: [['g', 136, 130, 240, 220]], 1: [['w', 70, 130, 150, 220], ['w', 300, 130, 150, 220]], 2: [['b', 180, 372, 310, 116], ['w', 370, 130, 110, 200]], 3: [['w', 120, 130, 190, 200], ['a', 370, 300, 112, 74]], 4: [['w', 156, 170, 200, 190]], 5: [['g', 186, 100, 140, 290]],
  6: [['g', 380, 170, 100, 170]], 7: [['g', 110, 140, 290, 230]], 9: [['b', 40, 372, 440, 116], ['w', 230, 140, 190, 190]], 10: [['b', 40, 372, 440, 116], ['g', 230, 140, 190, 190], ['a', 390, 40, 112, 74]], 11: [['b', 40, 372, 440, 116], ['w', 230, 140, 190, 190]],
  29: [['j', 70, 90, 372, 330]], 30: [['w', 70, 120, 150, 280], ['w', 290, 120, 150, 280]], 31: [['g', 150, 130, 210, 210], ['b', 60, 372, 400, 116]], 32: [['w', 80, 140, 130, 210], ['w', 300, 140, 130, 210], ['a', 200, 380, 112, 74]], 35: [['w', 50, 110, 170, 250], ['w', 290, 110, 170, 250]], 40: [['w', 206, 120, 90, 90]],
};
for (let i = 15; i < 29; i++) FEAT[i] = [[i === 24 || i === 27 ? 'r' : 's', 16, 150, 480, 362]];
export const SHOPK = ['general', 'pharmacy', 'cafe', 'mobile', 'sweets', 'tailor', 'cloth', 'autos', 'electronics', 'shut', 'tikka', 'books', 'shut', 'fruit'] as const;
export const PROP = { SHADE: 0, FRAME: 1, GRILL: 2, AC: 3, BALC: 4, JHAR: 5, HOUSING: 6, AWNING: 7, CRATES: 8, HANG: 9, SACKS: 10, TEA: 11, REHRI: 12, BIN: 13, PIPE: 14, DISH: 15, SOLAR: 16, METER: 17, BLADE: 18, HOLE: 19, TRASH: 20, COOLER: 21, CHAIR: 22, THARA: 23, LIP: 24, WASH: 25 } as const;
export interface ChunkOut {
  /** chowk islands: x, z, radius, area */ round: number[][];
  key: string; cx: number; cz: number;
  terrain: { pos: Float32Array; nor: Float32Array; uv: Float32Array; idx: Uint16Array; tex: Uint8Array };
  road: Geo; bld: Geo; det: Geo;
  trees: Float32Array; treeN: number; /** x0 z0 x1 z1 width top, see kerbs.ts */ kerb: Float32Array; kerbStart: Uint32Array; kerbItem: Uint32Array; plants: Float32Array; lamps: Float32Array; signs: any[]; misc: number[]; posts: Float32Array; boards: Float32Array; props: Float32Array;
  seg: Float32Array; segFlag: Uint8Array; cellStart: Uint32Array; cellItem: Uint32Array; lc: Uint8Array; shops: number; nb: number;
}
export interface Geo { pos: Float32Array; nor: Int8Array; uv: Float32Array; a: Uint8Array; c: Uint8Array; idx: Uint32Array; main?: number }

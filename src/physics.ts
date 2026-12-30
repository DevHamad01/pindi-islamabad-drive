// Rigid body helpers shared by the player and by traffic that has been hit.
// Conventions: forward = (sin yaw, cos yaw), left = (cos yaw, -sin yaw), yaw rate w > 0 turns left
export const GRAV = 9.81;
export interface Dyn { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; vx: number; vz: number; vy: number; w: number; wp: number; wr: number }
export interface Box { x: number; z: number; yaw: number; hl: number; hw: number }
export interface Contact { nx: number; nz: number; d: number; px: number; pz: number }
export const contact = (): Contact => ({ nx: 0, nz: 0, d: 0, px: 0, pz: 0 });
export const inertia = (m: number, L: number, W: number) => m * (L * L + W * W) / 12;

// separating axis test for two boxes seen from above; the normal points from b to a
export function overlap(a: Box, b: Box, o: Contact): boolean {
  const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw), dx = a.x - b.x, dz = a.z - b.z; let best = 1e9;
  for (let i = 0; i < 4; i++) {
    const ux = i === 0 ? as : i === 1 ? ac : i === 2 ? bs : bc, uz = i === 0 ? ac : i === 1 ? -as : i === 2 ? bc : -bs;
    const ra = a.hl * Math.abs(as * ux + ac * uz) + a.hw * Math.abs(ac * ux - as * uz), rb = b.hl * Math.abs(bs * ux + bc * uz) + b.hw * Math.abs(bc * ux - bs * uz), d = dx * ux + dz * uz, p = ra + rb - Math.abs(d);
    if (p <= 0) return false; if (p < best) { best = p; const s = d < 0 ? -1 : 1; o.nx = ux * s; o.nz = uz * s; }
  }
  o.d = best; let n = 0, X = 0, Z = 0; const add = (p: Box, ps: number, pc: number, q: Box, qs: number, qc: number) => { for (let k = 0; k < 4; k++) { const f = k & 1 ? p.hl : -p.hl, l = k & 2 ? p.hw : -p.hw, x = p.x + ps * f + pc * l, z = p.z + pc * f - ps * l, ex = x - q.x, ez = z - q.z; if (Math.abs(ex * qs + ez * qc) <= q.hl + .02 && Math.abs(ex * qc - ez * qs) <= q.hw + .02) { X += x; Z += z; n++; } } };
  add(a, as, ac, b, bs, bc); add(b, bs, bc, a, as, ac); if (n) { o.px = X / n; o.pz = Z / n; } else { o.px = b.x + dx * .5; o.pz = b.z + dz * .5; } return true;
}

// momentum exchange at the contact point, with friction and spin. Pass mb = Infinity for a wall. Returns the impulse
export function collideBodies(a: Dyn, ma: number, ia: number, b: Dyn | null, mb: number, ib: number, c: Contact, e: number, mu: number): number {
  const rx = c.px - a.x, rz = c.pz - a.z, sx = b ? c.px - b.x : 0, sz = b ? c.pz - b.z : 0;
  const rel = () => { let u = a.vx + a.w * rz, v = a.vz - a.w * rx; if (b) { u -= b.vx + b.w * sz; v -= b.vz - b.w * sx; } return [u, v]; }, im = 1 / ma, jm = b ? 1 / mb : 0, ii = 1 / ia, ji = b ? 1 / ib : 0;
  const push = (nx: number, nz: number, J: number) => { const ka = rz * nx - rx * nz; a.vx += J * im * nx; a.vz += J * im * nz; a.w += J * ka * ii; if (b) { const kb = sz * nx - sx * nz; b.vx -= J * jm * nx; b.vz -= J * jm * nz; b.w -= J * kb * ji; } };
  const eff = (nx: number, nz: number) => { const ka = rz * nx - rx * nz, kb = sz * nx - sx * nz; return im + jm + ka * ka * ii + kb * kb * ji; };
  const [u, v] = rel(), vn = u * c.nx + v * c.nz; if (vn >= 0) return 0; const J = -(1 + e) * vn / eff(c.nx, c.nz); push(c.nx, c.nz, J);
  const [u2, v2] = rel(), tx = -c.nz, tz = c.nx, vt = u2 * tx + v2 * tz, F = Math.max(-mu * J, Math.min(mu * J, -vt / eff(tx, tz))); push(tx, tz, F); return J;
}

// lowest point of a tilted box whose origin is the middle of its floor
export function lowest(pitch: number, roll: number, hw: number, H: number, hl: number) {
  const sr = Math.sin(roll), cr = Math.cos(roll), sp = Math.sin(pitch), cp = Math.cos(pitch); let m = 1e9;
  for (let k = 0; k < 8; k++) { const x = k & 1 ? hw : -hw, y = k & 2 ? H : 0, z = k & 4 ? hl : -hl; m = Math.min(m, (x * sr + y * cr) * cp - z * sp); } return m;
}
// tyre force over load for a slip angle: linear, peak near 8 degrees, then a slow fall
export const tyre = (a: number) => Math.sin(1.55 * Math.atan(7.5 * a));

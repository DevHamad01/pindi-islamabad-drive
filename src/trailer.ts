import type { World } from './world';
// Anything pulled behind: a container, the rear half of the metro bus, a trolley.
// The model's origin is the hitch; the body runs from +front to front-L behind it and rolls on an axle `len` behind the hitch
export interface TrailSpec { id: string; hitch: number; len: number; L: number; front: number; max: number; up: number }
export interface Trail { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; ax: number; az: number }
export function follow(t: Trail | undefined, v: { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }, S: TrailSpec, w: World): Trail {
  const hx = v.x + Math.sin(v.yaw) * S.hitch, hz = v.z + Math.cos(v.yaw) * S.hitch, hy = v.y - Math.sin(v.pitch) * S.hitch; if (!t || Math.hypot(hx - t.ax, hz - t.az) > S.len * 2) t = { x: hx, y: hy, z: hz, yaw: v.yaw, pitch: 0, roll: 0, ax: hx - Math.sin(v.yaw) * S.len, az: hz - Math.cos(v.yaw) * S.len };
  let yaw = Math.atan2(hx - t.ax, hz - t.az), d = yaw - v.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > S.max) yaw = v.yaw + Math.sign(d) * S.max; const s = Math.sin(yaw), c = Math.cos(yaw); t.ax = hx - s * S.len; t.az = hz - c * S.len; t.x = hx; t.z = hz; t.yaw = yaw;
  const l = w.surface(t.ax + c, t.az - s, hy + .5).h, r = w.surface(t.ax - c, t.az + s, hy + .5).h, ay = (l + r) / 2; t.y = hy; t.pitch += (-Math.atan2(hy - ay, S.len) - t.pitch) * .25; t.roll += (Math.atan2(l - r, 2) - t.roll) * .2; return t;
}

// Bones the game knows, in texture order
export const BONES = ['root', 'spine1', 'spine2', 'spine3', 'neck', 'head']; for (const s of ['L', 'R']) for (const b of ['clav', 'uarm', 'farm', 'farm2', 'hand', 'fA', 'fB', 'th', 'uleg', 'lleg', 'foot', 'toe']) BONES.push(b + s);
export const CHAINS = 6; for (let i = 0; i < CHAINS; i++) BONES.push('sk' + i + 'a', 'sk' + i + 'b'); // skirt panels
export const BI = Object.fromEntries(BONES.map((b, i) => [b, i]));

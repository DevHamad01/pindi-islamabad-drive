// Grounds of the landmark buildings, in the frame of the landmark (x east, z south, turned by its angle).
// in: the building with its plinth, out: edge of the lawns. Shared with the chunk workers, which turn bare soil inside into grass.
export interface GroundSpec { in: [number, number, number, number]; out: [number, number, number, number]; fence: 'rail' | 'wall' | ''; flags?: number; park?: boolean; sign: string }
export const GROUNDS: Record<string, GroundSpec> = {
  faisal: { in: [-164, -60, 92, 60], out: [-215, -112, 128, 112], fence: 'rail', park: true, sign: 'FAISAL MOSQUE' },
  parliament: { in: [-75, -60, 75, 60], out: [-118, -104, 122, 104], fence: 'rail', flags: 5, park: true, sign: 'PARLIAMENT HOUSE' },
  president: { in: [-85, -55, 85, 55], out: [-126, -100, 126, 100], fence: 'wall', flags: 3, park: true, sign: 'AIWAN-E-SADR' },
  supreme: { in: [-65, -60, 65, 60], out: [-104, -98, 108, 98], fence: 'rail', flags: 3, park: true, sign: 'SUPREME COURT OF PAKISTAN' },
  centaurus: { in: [-98, -18, 98, 56], out: [-122, -48, 122, 86], fence: '', flags: 3, park: true, sign: 'THE CENTAURUS' },
  saudipak: { in: [-27, -25, 27, 25], out: [-58, -56, 58, 56], fence: '', flags: 1, park: true, sign: 'SAUDI PAK TOWER' },
  monument: { in: [-46, -46, 46, 46], out: [-76, -76, 76, 76], fence: '', sign: 'PAKISTAN MONUMENT' },
  eiffel: { in: [-17, -17, 17, 17], out: [-48, -48, 48, 48], fence: '', sign: 'BAHRIA TOWN' },
};

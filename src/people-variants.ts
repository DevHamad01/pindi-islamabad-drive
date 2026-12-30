// Written by tools/people/rb.mjs - do not edit by hand
export interface Variant { id: string; sex: 'male' | 'female'; outfit: string; tops: number[]; bots: number[] | 'same'; pindi: number; isb: number; tone: [number, number] }
/** pindi / isb = how often this person is met in each city */
export const VARIANTS: Variant[] = [
  { id: 'sk1', sex: 'male', outfit: 'shalwar', tops: [0xf1eee6, 0xe4dfd2, 0xa9b7c4, 0x5d6a62, 0x8b7b62, 0x3a3f46, 0xc5b28d, 0x6f7f98, 0x6b5a4a, 0x2f3b4c], bots: 'same', pindi: 15, isb: 8, tone: [0.86, 1.06] },
  { id: 'sk2', sex: 'male', outfit: 'shalwar', tops: [0xf1eee6, 0xe4dfd2, 0xa9b7c4, 0x5d6a62, 0x8b7b62, 0x3a3f46, 0xc5b28d, 0x6f7f98, 0x6b5a4a, 0x2f3b4c], bots: 'same', pindi: 12, isb: 6, tone: [0.86, 1.06] },
  { id: 'sk3', sex: 'male', outfit: 'shalwar', tops: [0xf1eee6, 0xe4dfd2, 0xa9b7c4, 0x5d6a62, 0x8b7b62, 0x3a3f46, 0xc5b28d, 0x6f7f98, 0x6b5a4a, 0x2f3b4c], bots: 'same', pindi: 11, isb: 5, tone: [0.86, 1.06] },
  { id: 'waist', sex: 'male', outfit: 'waistcoat', tops: [0xf3f1ea, 0xe6e0d2, 0xb9c3cc, 0x8d99a5, 0xcdbb98], bots: [0x23252a, 0x3b2f28, 0x2c3440, 0x4a4438], pindi: 8, isb: 5, tone: [0.86, 1.06] },
  { id: 'elder', sex: 'male', outfit: 'shalwar', tops: [0xf1eee6, 0xe4dfd2, 0xc5b28d, 0xa9b7c4, 0x9a9184], bots: [0x4a4438, 0x5b4a3a, 0x3a3f46, 0x6b6250], pindi: 8, isb: 5, tone: [0.86, 1.06] },
  { id: 'pant1', sex: 'male', outfit: 'pant', tops: [0xe9ecef, 0x9fb4c9, 0x4f6d8f, 0x7d8a72, 0xb3a184, 0x5a3c44, 0x30353c, 0xc9d3dc], bots: [0x3a3e46, 0x6f6250, 0x2b303b, 0x55524c, 0x23252a], pindi: 7, isb: 11, tone: [0.86, 1.06] },
  { id: 'pant2', sex: 'male', outfit: 'pant', tops: [0xe9ecef, 0x9fb4c9, 0x4f6d8f, 0x7d8a72, 0xb3a184, 0x5a3c44, 0x30353c, 0xc9d3dc], bots: [0x3a3e46, 0x6f6250, 0x2b303b, 0x55524c, 0x23252a], pindi: 5, isb: 8, tone: [0.86, 1.06] },
  { id: 'pant3', sex: 'male', outfit: 'pant', tops: [0xffffff, 0xdfe6ee, 0x9fb4c9, 0xd9cfbf, 0x6f86a3], bots: [0x3a3e46, 0x6f6250, 0x2b303b, 0x55524c, 0x23252a], pindi: 5, isb: 10, tone: [0.86, 1.06] },
  { id: 'pant4', sex: 'male', outfit: 'pant', tops: [0xffffff], bots: [0x4a617f, 0x35435a, 0x6f86a3, 0x2b2f38], pindi: 3, isb: 6, tone: [0.86, 1.06] },
  { id: 'pant5', sex: 'male', outfit: 'pant', tops: [0x4a3a34, 0x2f3338, 0x38465a, 0x5b5f66, 0x6b2f34, 0x4b5148], bots: [0x4a617f, 0x35435a, 0x6f86a3, 0x2b2f38], pindi: 4, isb: 8, tone: [0.86, 1.06] },
  { id: 'police', sex: 'male', outfit: 'police', tops: [0x8fb0cf], bots: [0x1f2738], pindi: 1, isb: 2, tone: [0.86, 1.06] },
  { id: 'dup', sex: 'female', outfit: 'woman', tops: [0xa8324a, 0x2f7a78, 0xc98f35, 0x5b3a80, 0xd8aeb8, 0x24446b, 0x3f7a46, 0xb5532f, 0xe2d3bd, 0x6d8fb0], bots: [0xefe9df, 0x2b2f3a, 0x8c6d8f, 0xd9c08f, 0x7c2f3d, 0xc9b8a8], pindi: 7, isb: 7, tone: [0.86, 1.06] },
  { id: 'dup2', sex: 'female', outfit: 'woman', tops: [0xa8324a, 0x2f7a78, 0xc98f35, 0x5b3a80, 0xd8aeb8, 0x24446b, 0x3f7a46, 0xb5532f, 0xe2d3bd, 0x6d8fb0], bots: [0xefe9df, 0x2b2f3a, 0x8c6d8f, 0xd9c08f, 0x7c2f3d, 0xc9b8a8], pindi: 6, isb: 6, tone: [0.86, 1.06] },
  { id: 'abaya', sex: 'female', outfit: 'woman', tops: [0xffffff], bots: [0xffffff], pindi: 6, isb: 4, tone: [0.92, 1.06] },
  { id: 'woman', sex: 'female', outfit: 'woman', tops: [0xa8324a, 0x2f7a78, 0xc98f35, 0x5b3a80, 0xd8aeb8, 0x24446b, 0x3f7a46, 0xb5532f, 0xe2d3bd, 0x6d8fb0], bots: [0x2b2f3a, 0xefe9df, 0x3a3e46, 0x4a3a48], pindi: 1, isb: 6, tone: [0.86, 1.06] },
  { id: 'girl', sex: 'female', outfit: 'child', tops: [0xa8324a, 0x2f7a78, 0xc98f35, 0x5b3a80, 0xd8aeb8, 0x24446b, 0x3f7a46, 0xb5532f, 0xe2d3bd, 0x6d8fb0], bots: [0xefe9df, 0x2b2f3a, 0x8c6d8f, 0xd9c08f, 0x7c2f3d, 0xc9b8a8], pindi: 3, isb: 2, tone: [0.86, 1.06] },
  { id: 'boy', sex: 'male', outfit: 'child', tops: [0xffffff], bots: [0xffffff], pindi: 3, isb: 2, tone: [0.86, 1.06] },
  { id: 'rider', sex: 'male', outfit: 'rider', tops: [0xe9ecef, 0x9fb4c9, 0x4f6d8f, 0x7d8a72, 0xb3a184, 0x5a3c44, 0x30353c, 0xc9d3dc], bots: [0x3a3e46, 0x6f6250, 0x2b303b, 0x55524c, 0x23252a], pindi: 0, isb: 0, tone: [0.86, 1.06] },
  { id: 'rider2', sex: 'male', outfit: 'rider', tops: [0xf1eee6, 0xe4dfd2, 0xa9b7c4, 0x5d6a62, 0x8b7b62, 0x3a3f46, 0xc5b28d, 0x6f7f98, 0x6b5a4a, 0x2f3b4c], bots: 'same', pindi: 0, isb: 0, tone: [0.86, 1.06] },
];

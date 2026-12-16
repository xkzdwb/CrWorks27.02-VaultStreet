// Vault Street — fixed palette, layout and tuning constants.

// Exactly 64 colours. The post shader snaps every pixel to the nearest one (OKLab).
export const PAL_HEX = [
  // ink + neutrals
  '#0d1020', '#1d2233', '#2c3346', '#4a5364', '#767f8f', '#a8b0bc', '#d5dae2', '#f4f6f9',
  // cream + timber
  '#4b3320', '#6b4a2b', '#93683c', '#b98b56', '#d4ac7c', '#e8ceac', '#f6ead2', '#fffdf6',
  // greens
  '#243a24', '#2f4f2e', '#3f6a37', '#568942', '#74a94f', '#96c563', '#bbdb86', '#dceda8',
  // teal
  '#17333a', '#214c50', '#2f6b68', '#3f8d80', '#57ab98', '#7fcdb6', '#a9e5cf', '#d4f4e6',
  // blues
  '#16263f', '#1f3d63', '#2c5687', '#3a76a8', '#579bc9', '#82c1e0', '#b4e0ef', '#dbf2f9',
  // reds
  '#3a1224', '#5e1b2e', '#8a2639', '#b23440', '#d2554b', '#ea7a63', '#f4a184', '#f9c6ae',
  // yellows
  '#4a3512', '#6f5020', '#98702a', '#bf9337', '#e0b54c', '#f2cf6d', '#fbe49a', '#fdf4c8',
  // plum + skin
  '#2a2140', '#42355f', '#645089', '#8f79b5', '#c0aede', '#e6b892', '#c58a5e', '#8d5a3b',
];

export const INK = '#0d1020';

// island / road layout (world units, ~1 unit = half a person)
export const LAY = {
  island: { hw: 32, hd: 27, r: 12 },
  loop: { hw: 24, hd: 15.5, r: 8 },
  roadHalf: 2.6,
  lane: 1.3,
  curbY: 0.16,
  sidewalkOut: 3.55,
  sidewalkIn: -3.45,
  groundY: 0,
};

// where the story happens
export const SPOT = {
  bay: { x: -13.5, z: 19.9, h: 0 },     // sedan parking bay on South St
  bankDoor: { x: -3, z: -1.7 },
  bankFront: { x: -3, z: -3.2 },
  counter: { x: -3, z: -7.4 },
  vault: { x: -5.6, z: -9.4 },
  backdoor: { x: 1.2, z: -9.4 },
  stationDoor: { x: -8.5, z: -21.0 },
  stationLot: { x0: -19.5, x1: -14.5, z: -24.8, back: -20.6 },
  roadblock: { x: 2.5, z: -14.9 },
  crossSouth: { x: -9.2 },
  crossNorth: { x: 7.6 },
  park: { x: -14, z: 3.4 },
};

export const TIME = {
  heistAuto: 26,       // seconds before a heist starts on its own
  crossWalk: 9.5,
  inside: 9,
  alarm: 5,
  escape: 8,
  chaseMin: 6,
  arrest: 14,
  tow: 8,
  bail: 16,
};

export const MONEY = ['$', '$$', '$', '$$$'];
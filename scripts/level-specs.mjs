// Design specs for the campaign levels (input to scripts/design-levels.mjs).
// p is the target range for the random-throw win chance (see tests/solver.js difficulty()).
// minWinPower / maxWinPower force a level to need a hard throw or a soft one.
const PAD = { x: 300, y: 900 };
export const SPECS = [
  { id: 'first-light', name: 'First Light', hint: 'Drag back from anywhere and let go. Graze a star to light it.', pad: PAD, par: 1, p: [0.01, 0.2],
    throws: [{ deg: [262, 278], power: [0.3, 0.7], k: 3, from: 0.15, to: 0.85 }] },
  { id: 'the-bend', name: 'The Bend', hint: 'Giants pull your throw. A soft throw bends the most.', pad: PAD, par: 1, p: [0.004, 0.03], maxWinPower: 0.45,
    giants: [{ x: 300, y: 520, mass: 8, r: 24 }], throws: [{ deg: [235, 305], power: [0.05, 0.35], k: 3, from: 0.15, to: 0.8 }] },
  { id: 'escape-velocity', name: 'Escape Velocity', hint: 'Soft throws get captured. Throw hard to break free.', pad: PAD, par: 1, p: [0.003, 0.025], minWinPower: 0.5,
    giants: [{ x: 360, y: 560, mass: 9, r: 24 }], throws: [{ deg: [250, 290], power: [0.75, 1], k: 3, from: 0.15, to: 0.85 }] },
  { id: 'the-void', name: 'The Void', hint: 'Voids push you away, and touching one ends the throw. Bank off it.', pad: PAD, par: 1, p: [0.002, 0.02],
    voids: [{ x: 300, y: 520, mass: -3, r: 24 }], throws: [{ deg: [245, 295], power: [0.1, 0.8], k: 4, from: 0.12, to: 0.82 }] },
  { id: 'two-hands', name: 'Two Hands', hint: 'Some looms need two throws. Lit stars stay lit.', pad: PAD, par: 2, p: [0.0008, 0.015],
    giants: [{ x: 300, y: 420, mass: 5, r: 20 }], throws: [{ deg: [215, 250], power: [0.2, 0.9], k: 2, from: 0.2, to: 0.8 }, { deg: [290, 325], power: [0.2, 0.9], k: 2, from: 0.2, to: 0.8 }] },
  { id: 'slingshot', name: 'Slingshot', hint: 'Skim close to the giant and let it whip you around.', pad: PAD, par: 1, p: [0.0006, 0.01],
    giants: [{ x: 300, y: 430, mass: 10, r: 26 }], throws: [{ deg: [245, 295], power: [0.05, 0.5], k: 4, from: 0.12, to: 0.85 }] },
  { id: 'binary', name: 'Binary', hint: 'Two giants, one gap. Thread it with a hard throw.', pad: PAD, par: 1, p: [0.006, 0.015], minWinPower: 0.4, jitter: 40,
    giants: [{ x: 170, y: 520, mass: 7, r: 22 }, { x: 430, y: 380, mass: 7, r: 22 }], throws: [{ deg: [250, 290], power: [0.6, 1], k: 3, from: 0.12, to: 0.88 }] },
  { id: 'fork', name: 'Fork', hint: 'One giant, one void, two throws. Plan both.', pad: PAD, par: 2, p: [0.0002, 0.006],
    giants: [{ x: 200, y: 380, mass: 7, r: 22 }], voids: [{ x: 400, y: 560, mass: -3, r: 22 }],
    throws: [{ deg: [230, 270], power: [0.05, 0.9], k: 3, from: 0.15, to: 0.85 }, { deg: [270, 320], power: [0.05, 0.9], k: 2, from: 0.15, to: 0.85 }] },
  { id: 'gatekeepers', name: 'Gatekeepers', hint: 'Two voids guard the gate. Only a fast throw slips between.', pad: PAD, par: 1, p: [0.0008, 0.003], minWinPower: 0.45, jitter: 50,
    voids: [{ x: 190, y: 520, mass: -3, r: 22 }, { x: 410, y: 520, mass: -3, r: 22 }], giants: [{ x: 300, y: 230, mass: 6, r: 22 }],
    throws: [{ deg: [258, 282], power: [0.6, 1], k: 4, from: 0.12, to: 0.88 }] },
  { id: 'orbit', name: 'Orbit', hint: 'Go all the way around. Then come back for the rest.', pad: PAD, par: 2, p: [0.00005, 0.003],
    giants: [{ x: 300, y: 460, mass: 11, r: 26 }], throws: [{ deg: [240, 300], power: [0.05, 0.6], k: 3, from: 0.12, to: 0.9 }, { deg: [240, 300], power: [0.3, 1], k: 2, from: 0.15, to: 0.85 }] },
  { id: 'tangle', name: 'Tangle', hint: 'Three throws, three paths. Every star counts.', pad: PAD, par: 3, p: [0.000005, 0.002],
    giants: [{ x: 170, y: 400, mass: 7, r: 22 }, { x: 430, y: 300, mass: 7, r: 22 }], voids: [{ x: 320, y: 600, mass: -3, r: 22 }],
    throws: [{ deg: [220, 260], power: [0.05, 0.9], k: 2, from: 0.15, to: 0.85 }, { deg: [260, 290], power: [0.05, 0.9], k: 2, from: 0.15, to: 0.85 }, { deg: [290, 330], power: [0.05, 0.9], k: 2, from: 0.15, to: 0.85 }] },
  { id: 'the-loom', name: 'The Loom', hint: 'Everything you have learned. Weave the whole sky.', pad: PAD, par: 3, p: [0.0000005, 0.0008],
    giants: [{ x: 150, y: 300, mass: 8, r: 24 }, { x: 450, y: 300, mass: 8, r: 24 }, { x: 300, y: 560, mass: 5, r: 20 }], voids: [{ x: 300, y: 170, mass: -3, r: 22 }],
    throws: [{ deg: [225, 265], power: [0.05, 1], k: 3, from: 0.12, to: 0.88 }, { deg: [265, 280], power: [0.4, 1], k: 2, from: 0.12, to: 0.88 }, { deg: [280, 320], power: [0.05, 1], k: 3, from: 0.12, to: 0.88 }] },
];

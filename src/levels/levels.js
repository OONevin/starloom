// Level data. Coordinates are in the 720 x 720 play area (y grows downward).
// stars  : targets to light (small mass, can be flown through)
// giants : heavy attracting bodies with a solid core
// voids  : repelling bodies with a solid core
// Every level is checked by tests/levels.test.js: valid data, solvable within its launches, and par reachable.
export const LEVELS = [
  {
    id: 'first-light',
    name: 'First Light',
    hint: 'Drag back from anywhere and let go. Graze a star to light it.',
    pad: { x: 360, y: 640 },
    stars: [
      { x: 345, y: 480 },
      { x: 372, y: 340 },
      { x: 350, y: 190 },
    ],
    launches: 3,
    par: 1,
  },
  {
    id: 'the-bend',
    name: 'The Bend',
    hint: 'Giants pull your throw. Let the big one bend it around.',
    pad: { x: 140, y: 620 },
    stars: [
      { x: 197, y: 425 },
      { x: 353, y: 254 },
      { x: 589, y: 229 },
    ],
    giants: [{ x: 380, y: 360, mass: 8, r: 24 }],
    launches: 3,
    par: 1,
  },
  {
    id: 'the-void',
    name: 'The Void',
    hint: 'Voids push you away, and touching one ends the throw. Bank off it.',
    pad: { x: 360, y: 660 },
    stars: [
      { x: 358, y: 569 },
      { x: 352, y: 447 },
      { x: 274, y: 437 },
      { x: 161, y: 480 },
    ],
    giants: [
      { x: 180, y: 200, mass: 6, r: 22 },
      { x: 560, y: 220, mass: 6, r: 22 },
    ],
    voids: [{ x: 360, y: 360, r: 24, mass: -3 }],
    launches: 3,
    par: 1,
  },
  {
    id: 'slingshot',
    name: 'Slingshot',
    hint: 'Skim close to the giant and let it whip you around its far side.',
    pad: { x: 200, y: 650 },
    stars: [
      { x: 240, y: 508 },
      { x: 317, y: 330 },
      { x: 476, y: 304 },
      { x: 587, y: 461 },
    ],
    giants: [{ x: 400, y: 300, mass: 10, r: 26 }],
    launches: 3,
    par: 1,
  },
];

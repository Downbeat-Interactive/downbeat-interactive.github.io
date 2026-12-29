// The portrait course rotates as a unit on wider screens. All distances are
// in the same world space regardless of touch resolution or aspect ratio.
export const W = 420, H = 700, SECONDS = 18, COUNT = 30, HOME = 84, GATE = 80;
export const DT = 1 / 60, REACH = 82, STROKE = 108;
const clamp = (n, a, b) => Math.max(a, Math.min(n, b));

// Half-width at each height. Rendering and collision use the same outlines.
export const rock = [[274, 0], [299, 36], [331, 59], [367, 66], [400, 53], [424, 29], [444, 0]];
export const bank = [[228, 0], [255, 24], [293, 28], [335, 49], [365, 51], [388, 35], [435, 30], [481, 0]];

// Banks hug opposite shores. The terns meet the larger y values first.
export const shores = {
  narrows: [
    [[168, 0], [228, 28], [254, 22], [296, 55], [337, 123], [368, 173], [397, 182], [420, 157], [462, 77], [489, 51], [525, 0]],
    [[111, 0], [136, 63], [166, 97], [201, 167], [229, 188], [257, 171], [288, 103], [331, 62], [381, 48], [425, 59], [475, 0]]
  ],
  crosswind: [
    [[108, 0], [130, 69], [151, 102], [172, 109], [194, 89], [212, 45], [229, 0]],
    [[275, 0], [302, 46], [329, 88], [361, 108], [388, 78], [415, 0]]
  ]
};

// The visible wind lanes and the force sample the same moving centreline.
export const fronts = [
  { y: 441, side: 1, force: 73 },
  { y: 258, side: -1, force: 83 }
];
export const BAND = 45;
export function frontY(front, x, t) {
  return front.y + 14 * Math.sin(t * .9 + front.side) + front.side * (x - W / 2) * .08;
}

function widthAt(profile, y) {
  for (let i = 1; i < profile.length; i++) {
    const [a, u] = profile[i - 1], [b, v] = profile[i];
    if (a <= y && y <= b) return u + (v - u) * (y - a) / (b - a);
  }
  return -10;
}

export function launch(route = 'islands') {
  const birds = Array.from({ length: COUNT }, (_, i) => {
    const col = i % 6, row = Math.floor(i / 6);
    return {
      x: W / 2 + (col - 2.5) * 29 + (row % 2 ? 4 : -4) + 3 * Math.sin(i * 7),
      y: 546 + row * 20 + Math.abs(col - 2.5) * 7 + 4 * Math.cos(i * 5),
      vx: 2 * Math.cos(i), vy: -32, phase: i * 2.4, lift: 0
    };
  });
  return { route, seconds: route === 'islands' ? SECONDS : 20, birds, home: 0, ticks: 0, bursts: [] };
}

// Integrate the drag in short spatial steps. One fast pointer event and a
// stream of small moves apply the same bounded gust along the same path.
export function blow(flight, from, to, budget) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const distance = Math.min(budget, length);
  if (!distance) return 0;
  const steps = Math.ceil(distance / 5);
  for (const b of flight.birds) {
    let weight = 0;
    for (let j = 0; j < steps; j++) {
      const f = (j + .5) / steps * distance / length;
      const x = b.x - from.x - f * dx, y = b.y - from.y - f * dy;
      weight += Math.max(0, 1 - (x * x + y * y) / (REACH * REACH)) ** 2;
    }
    if (!weight) continue;
    const push = weight / steps * distance / length;
    b.vx = clamp(b.vx + dx * push * 1.7, -135, 135);
    b.vy = clamp(b.vy + dy * push * .9, -86, -4);
    b.lift = Math.min(1, b.lift + length * push / 36);
  }
  return distance;
}

export function step(f) {
  const t = ++f.ticks * DT;
  // Read all neighbours before moving anyone. Terns match nearby headings,
  // keep wing room, and gently seek the inlet once the headland is behind.
  for (const b of f.birds) {
    const side = b.x - W / 2, off = Math.abs(side);
    let ax = -1.4 * b.vx + 5 * Math.sin(2.1 * t + b.phase);
    let ay = 2 * (-32 - b.vy) + 4 * Math.cos(2.5 * t + b.phase);
    if (f.route === 'islands' && b.y > 352 && b.y < 522) {
      const near = Math.sin((b.y - 352) * Math.PI / 170);
      ax += 23 * near * clamp(side / 48, -1, 1) * clamp((121 - off) / 50, 0, 1);
    }
    if (f.route === 'crosswind') {
      for (const front of fronts) {
        const d = (b.y - frontY(front, b.x, t)) / BAND;
        if (Math.abs(d) < 1) ax += front.side * front.force * (1 - d * d);
      }
    }
    if (b.y < 272) ax -= side * .068;
    if (off > 123 && b.y < 560 && b.y > 305) ax -= Math.sign(side) * (off - 123) * .8;
    if (off > 170) ax -= Math.sign(side) * (off - 170) * 3;
    for (const n of f.birds) {
      if (n === b) continue;
      const x = n.x - b.x, y = n.y - b.y, d2 = x * x + y * y;
      if (d2 > 55 * 55) continue;
      const local = 1 - d2 / (55 * 55);
      const space = d2 < 24 * 24 ? 3.4 * (24 / Math.sqrt(d2 + .1) - 1) : 0;
      ax += x * (.055 * local - space) + .09 * local * (n.vx - b.vx);
      ay += y * (.04 * local - space) + .07 * local * (n.vy - b.vy);
    }
    b.ax = ax;
    b.ay = ay;
  }

  for (let i = f.birds.length - 1; i >= 0; i--) {
    const b = f.birds[i];
    b.vx += b.ax * DT;
    b.vy = Math.min(-4, b.vy + b.ay * DT);
    b.x = clamp(b.x + b.vx * DT, 10, W - 10);
    b.y += b.vy * DT;
    b.lift = Math.max(0, b.lift - DT * 1.5);
    const off = Math.abs(b.x - W / 2);
    const coast = shores[f.route];
    const hit = coast
      ? b.x < widthAt(coast[0], b.y) + 3 || W - b.x < widthAt(coast[1], b.y) + 3
      : off < widthAt(rock, b.y) + 3 || W / 2 - off < widthAt(bank, b.y) + 3;
    if (hit || b.y <= HOME) {
      const safe = !hit && off <= GATE;
      if (safe) f.home++;
      f.bursts.push({ x: b.x, y: b.y, safe, time: t });
      f.birds.splice(i, 1);
    }
  }
}

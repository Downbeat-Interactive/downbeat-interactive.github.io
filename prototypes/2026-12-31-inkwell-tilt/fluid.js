// Tray coordinates are independent of screen size. Ribs are round-ended lines.
export const W = 540, H = 460, STEP = 1 / 100, FULL = 39;
export const trays = [
  {
    drops: [[135, 77], [405, 77]],
    wells: [[135, 389], [405, 389]],
    ribs: [135, 405].flatMap(x => [
      [x, 195, x, 195, 18],
      [x - 98, 243, x - 49, 321, 12], [x + 98, 243, x + 49, 321, 12],
    ]),
  },
  {
    drops: [[350, 77], [153, 77]],
    wells: [[60, 398], [480, 398]],
    ribs: [[0, 169, 255, 169, 14], [143, 283, 403, 283, 14]],
  },
  {
    drops: [[84, 76], [456, 384]],
    wells: [[475, 64], [65, 396]],
    ribs: [[172, 0, 172, 142, 14], [368, 318, 368, 460, 14],
      [0, 316, 101, 316, 14], [439, 144, 540, 144, 14]],
  },
];

export function pour(index) {
  const { drops, wells, ribs } = trays[index];
  const ink = [];
  drops.forEach(([x, y], dye) => {
    // A loose spiral with three stray beads gives each pool a soft edge.
    for (let n = 0; n < 64; n++) {
      const angle = n * 2.4 + dye;
      const r = n > 60 ? 60 + (n % 3)*3 : 5.9 * Math.sqrt(n);
      ink.push({ x: x + r * Math.cos(angle), y: y + r * Math.sin(angle), vx: 0, vy: 0, dye });
    }
  });
  return { ink, ribs, drops, wells: wells.map(([x, y]) => ({ x, y, fill: 0, pulse: 0, bounce: 0 })),
    dx: 0, dy: 0, done: false };
}

// A little surface tension and viscosity between neighbours. Opposite inks
// can push each other, but never exchange pigment.
function neighbours(ink) {
  for (let i = 0; i < ink.length; i++) {
    const a = ink[i];
    for (let j = i + 1; j < ink.length; j++) {
      const b = ink[j], x = b.x - a.x, y = b.y - a.y, d2 = x*x + y*y;
      if (d2 >= 18*18 || !d2) continue;
      const d = Math.sqrt(d2), same = a.dye === b.dye;
      const gap = (same ? 10 : 12) - d;
      const push = gap > 0 ? 9 * gap : same ? -.12 * (18 - d) : 0;
      const drag = (18 - d) * (same ? .005 : .002);
      const ix = x * push / d + (a.vx - b.vx) * drag;
      const iy = y * push / d + (a.vy - b.vy) * drag;
      a.vx -= ix; b.vx += ix;
      a.vy -= iy; b.vy += iy;
    }
  }
}

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function collide(p, x, y, r, bounce = .16) {
  const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy) || 1;
  const nx = dx / d, ny = dy / d;
  p.x = x + nx * r;
  p.y = y + ny * r;
  const speed = (p.vx * nx + p.vy * ny) * (1 + bounce);
  if (r > d ? speed < 0 : speed > 0) {
    p.vx -= nx * speed;
    p.vy -= ny * speed;
  }
}

function confine(p, ribs) {
  for (const [ax, ay, bx, by, r] of ribs) {
    const dx = bx - ax, dy = by - ay;
    const t = clamp(((p.x - ax)*dx + (p.y - ay)*dy) / (dx*dx + dy*dy || 1), 0, 1);
    const x = ax + t*dx, y = ay + t*dy;
    if ((p.x-x)**2 + (p.y-y)**2 < (r+5)**2) collide(p, x, y, r+5);
  }
  const x = clamp(p.x, 30, W-30), y = clamp(p.y, 30, H-30);
  if ((p.x-x)**2 + (p.y-y)**2 > 25**2) collide(p, x, y, 25);
}

export function step(tray) {
  const { ink, ribs, wells, dx, dy } = tray;
  if (!(dx || dy)) return;
  neighbours(ink);
  for (const w of wells) {
    w.pulse = Math.max(0, w.pulse - STEP);
    w.bounce = Math.max(0, w.bounce - STEP);
  }
  for (let i = ink.length - 1; i >= 0; i--) {
    const p = ink[i], well = wells[p.dye], other = wells[1 - p.dye];
    const x = well.x - p.x, y = well.y - p.y, dist = Math.hypot(x, y);
    if (dist < 39) {
      ink.splice(i, 1);
      if (well.fill < FULL) {
        well.fill++;
        well.pulse = well.fill === FULL ? .55 : .16;
      }
      continue;
    }
    // Absorbent rims draw their own ink, but bead up the other pigment.
    const pull = Math.max(0, 69 - dist) * 1.6;
    p.vx = clamp(.967 * p.vx + STEP * (875 * dx + pull * x), -380, 380);
    p.vy = clamp(.967 * p.vy + STEP * (875 * dy + pull * y), -380, 380);
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    confine(p, ribs);
    if ((p.x-other.x)**2 + (p.y-other.y)**2 < 48**2) {
      collide(p, other.x, other.y, 48, .68);
      if (!other.repelled) other.bounce = 1;
      other.repelled = true;
    }
  }
  tray.done = wells.every(w => w.fill === FULL);
}

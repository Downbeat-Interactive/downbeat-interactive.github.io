// Coordinates are in compass spans. X is along the crossing.
export const TAU = Math.PI * 2;
export const LENGTH = 80;
const unit = Math.PI / 180;
const stones = [];
function stone(x, y, r, gold = false) {
  const rock = { x, y, r, gold, id: stones.length };
  stones.push(rock);
  return rock;
}
const first = stone(0, 0, .433);
let end = first;
function stride(angle, radius) {
  end = stone(end.x + Math.cos(angle*unit), end.y + Math.sin(angle*unit), radius);
}

// Both branches use the same span. Two hops across the chord or three
// around the outside, with a common exit that works from either direction.
function fork(side, width, radius) {
  const { x, y } = end;
  const a = (width - 1) / 2, b = width / 2;
  const offset = side * Math.sqrt(1 - a*a);
  stone(x + a, y + offset, .35);
  stone(x + b, y - side * Math.sqrt(1 - b*b), radius, true);
  stone(x + a + 1, y + offset, .34);
  end = stone(x + width, y, .36);
}

stride(-8, .51);
stride(22, .415);
stride(-14, .38);
fork(-1, 1.8, .236);
stride(27, .37);
stride(-21, .355);
stride(10, .34);
fork(1, 1.84, .213);
stride(-24, .33);
stride(5, .345);
fork(-1, 1.76, .2);
stride(29, .335);
stride(-23, .32);
stride(2, .415);

// Keep only stones that can still be reached. Behind the new pivot, the
// previous stone and the unused side of a fork sink out of play.
for (const a of stones.slice().reverse()) {
  a.metres = Math.round(LENGTH * a.x / end.x);
  a.next = stones.filter(b => b.x > a.x && Math.abs(Math.hypot(b.x-a.x, b.y-a.y) - 1) <= b.r);
  a.ahead = new Set(a.next.flatMap(b => [b, ...b.ahead]));
}

export function start() {
  return { pivot: first, angle: -1.69, period: 3.35, hops: 0, age: 0, mode: 'swing' };
}

export function pose(run) {
  const { pivot, angle, period, age, contact } = run;
  // Seat the new pin at the centre, freeing the other foot immediately.
  const settle = contact ? Math.max(0, 1 - age/.15)**2 : 0;
  const x = pivot.x + (contact ? contact.x - pivot.x : 0) * settle;
  const y = pivot.y + (contact ? contact.y - pivot.y : 0) * settle;
  // Blend the small angular offset slowly enough to keep turning clockwise
  // even after catching the trailing edge of the widest stone.
  const turn = Math.max(0, 1 - age/.39);
  const spin = run.mode === 'clear' ? 0 : TAU * age / period;
  const heading = angle + spin + (contact ? contact.error * turn*turn * (3-2*turn) : 0);
  const tip = { x: x + Math.cos(heading), y: y + Math.sin(heading) };
  const hit = pivot.next.find(b => Math.hypot(b.x-tip.x, b.y-tip.y) <= b.r);
  return { x, y, heading, tip, hit };
}

// Judge the very pose shown on screen, including the edge of each stone.
export function plant(run, { hit, tip, heading }) {
  if (!hit) return { ...run, mode: 'miss' };
  const dx = hit.x - run.pivot.x, dy = hit.y - run.pivot.y;
  const bearing = Math.atan2(dy, dx);
  return {
    pivot: hit, previous: run.pivot, angle: bearing + Math.PI,
    contact: { ...tip, error: Math.atan2(Math.sin(heading-bearing), Math.cos(heading-bearing)) },
    period: 2.98 - .55 * hit.metres / LENGTH, age: 0, hops: run.hops + 1,
    mode: hit === end ? 'clear' : 'swing',
  };
}

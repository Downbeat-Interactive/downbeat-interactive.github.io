// Coordinates are in compass spans. X is along the crossing.
export const TAU = Math.PI * 2;
const unit = Math.PI / 180;

function crossing(name, length, hint, layout, pace = 2.98, gain = .55, wave = 2.1) {
  const stones = [];
  function stone(x, y, r, gold = false, drift = 0) {
    const rock = { x, y, r, gold, drift, turn: 1, id: stones.length };
    stones.push(rock);
    return rock;
  }
  const first = stone(0, 0, .433);
  let end = first;
  function stride(angle, radius, drift = 0, reach = 1) {
    end = stone(end.x + reach*Math.cos(angle*unit), end.y + reach*Math.sin(angle*unit), radius, false, drift);
  }
  // Bend back towards the next rung. Wide pads keep the early catch forgiving.
  function zigzag(count, angle = 42, radius = .40) {
    // Use the centre line to avoid whipping the camera from side to side.
    const track = end.y - Math.sin(angle*unit)/2;
    end.track = track;
    for (let i=0; i<count; i++) {
      const side = i%2 ? 1 : -1;
      stride(side*angle, radius);
      end.turn = side;
      end.track = track;
    }
  }
  // The outer line takes one extra hop. On Drift the inside line moves.
  function fork(side, width, radius, drift = 0, extra = 0) {
    const { x, y } = end;
    const a = (width - 1) / 2, b = width / 2;
    const offset = side * Math.sqrt(1 - a*a);
    stone(x + a, y + offset, .35);
    for (let i = 0; i <= extra; i++) {
      stone(x + b + i, y - side * Math.sqrt(1 - b*b), radius, true, i ? -drift : drift);
      stone(x + a + 1 + i, y + offset, .34);
    }
    end = stone(x + width + extra, y, .36);
  }
  layout({ stride, fork, stone, zigzag });
  end = stones.at(-1);
  // Join only stones crossed by the free tip. Drift is bounded so that
  // each of these edges stays reachable throughout the tide.
  for (const a of stones.slice().sort((a, b) => b.x-a.x)) {
    a.metres = Math.round(length * a.x / end.x);
    a.next = stones.filter(b => b.x > a.x && Math.abs(Math.hypot(b.x-a.x, b.y-a.y) - 1) <= b.r);
    a.minimum = a === end ? 0 : 1 + Math.min(...a.next.map(b => b.minimum));
    a.ahead = new Set(a.next.flatMap(b => [b, ...b.ahead]));
  }
  return { name, length, first, end, hint, pace, gain, wave };
}

export const courses = [
  crossing('Cove', 80, 'Gold skips a hop', ({ stride, fork }) => {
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
  }),
  crossing('Pearls', 50, 'Aim for the brass marks', ({ stride, fork }) => {
    // The orbit grazes alternating inside and outside edges of the disks.
    stride(-15, .44);
    stride(-26, .31, 0, 1.20);
    stride(18, .29, 0, .82);
    stride(28, .32, 0, 1.20);
    stride(0, .36);
    fork(1, 1.78, .225);
    stride(-5, .285, 0, .82);
    stride(-31, .305, 0, 1.21);
    stride(32, .285, 0, .82);
    stride(6, .405);
  }, 3.15, .40),
  crossing('Weave', 60, 'Find the shortest line', ({ stride, stone }) => {
    stride(0, .46);
    // A triangular lattice. Breaks in the two rails force a change of line.
    // Stagger the rails so even a switch two steps ahead fits on a phone.
    const rail = .69, along = x => 1 + (x-1)*1.09;
    for (const x of [1.5, 2.5, 4.5, 5.5, 6.5, 8.5, 9.5, 10.5]) stone(along(x), -rail, .33);
    for (const x of [2.5, 3.5, 4.5, 7.5, 8.5, 9.5, 10.5]) stone(along(x), rail, .33);
    for (const x of [2, 4, 8]) stone(along(x), 0, .235, true);
    for (const x of [3, 5, 7, 9, 11]) stone(along(x), 0, .345);
    // Finish from the last rail junction.
    stone(along(11)+1, 0, .405);
  }),
  crossing('Drift', 70, 'Watch the current', ({ stride, fork }) => {
    stride(0, .45);
    stride(0, .35, .29);
    stride(0, .36);
    fork(-1, 1.68, .245, .15);
    stride(0, .335);
    stride(0, .315, .215);
    stride(0, .31, -.215);
    stride(0, .35);
    fork(1, 1.68, .23, -.145, 1);
    stride(0, .34);
    stride(0, .30, -.28);
    stride(0, .41);
  }),
  crossing('Quickstep', 55, 'Catch the pairs', ({ stride, fork }) => {
    // With a clockwise swing, every right-to-left cut is a quick second beat.
    stride(0, .45);
    for (const a of [33, -33, 39, -39, 0]) stride(a, .41);
    fork(-1, 1.8, .315);
    for (const a of [0, 42, -42, 37, -37, 4]) stride(a, .415);
  }, 1.97, .35),
  crossing('Bounce', 50, 'Swing flips on the bends', ({ stride, zigzag }) => {
    stride(0, .45);
    zigzag(4);
    stride(0, .43);
    stride(0, .42);
    // Break the steady bounce with a longer arc and a tight pair.
    zigzag(2, 42, .35);
    zigzag(2, 22, .325);
    zigzag(2, 47, .32);
    stride(0, .40);
  }, 2.05, .33),
  crossing('Riptide', 55, 'Catch the moving pairs', ({ stride, fork }) => {
    stride(0, .44);
    stride(0, .35, .25);
    stride(0, .32, -.26);
    stride(0, .35);
    fork(1, 1.68, .235, .155);
    stride(0, .33);
    stride(0, .30, -.27);
    stride(0, .30, .265);
    stride(0, .30, -.24);
    stride(0, .31);
    stride(0, .38);
  }, 2.12, .26, 2.65),
  crossing('Ladder', 45, 'Zigzag or skip a rung', ({ stride, zigzag }) => {
    // Each straight jump only grazes the edge. The diagonal arrives first.
    stride(0, .45);
    zigzag(6, 55, .305);
    // Offset the second flight. A straight skim must pause at this bend.
    stride(24, .41);
    zigzag(8, 54, .26);
    stride(0, .43);
  }, 2.20, .28),
  crossing('Flash', 65, 'Two fast runs · One fork', ({ stride, fork, zigzag }) => {
    stride(0, .46);
    zigzag(2, 42, .36);
    zigzag(2, 23, .31);
    zigzag(2, 46, .33);
    stride(0, .36);
    fork(-1, 1.8, .255);
    stride(0, .335);
    zigzag(2, 44, .32);
    zigzag(2, 18, .30);
    zigzag(4, 46, .32);
    stride(0, .39);
  }, 1.68, .44),
];

export function start(course = courses[0]) {
  return { course, pivot: course.first, angle: -1.69, period: 3.35, hops: 0,
    perfects: 0, age: 0, elapsed: 0, mode: 'swing' };
}

export function pose(run) {
  const { pivot, angle, period, age, contact } = run;
  const tide = Math.sin((run.elapsed + (run.mode === 'clear' ? 0 : age))*TAU/run.course.wave);
  const level = b => b.y + b.drift*tide;
  // Seat the new pin at the centre, freeing the other foot immediately.
  const settle = contact ? Math.max(0, 1 - age/.15)**2 : 0;
  const x = pivot.x + (contact ? contact.x - pivot.x : 0) * settle;
  const y = level(pivot) + (contact ? contact.dy : 0) * settle;
  // Blend the small angular offset slowly enough to keep turning clockwise
  // even after catching the trailing edge of the widest stone.
  const turn = Math.max(0, 1 - age/.39);
  const spin = run.mode === 'clear' ? 0 : pivot.turn * TAU * age / period;
  const heading = angle + spin + (contact ? contact.error * turn*turn * (3-2*turn) : 0);
  const tip = { x: x + Math.cos(heading), y: y + Math.sin(heading) };
  const gap = b => Math.hypot(b.x-tip.x, level(b)-tip.y) - b.r;
  const hit = pivot.next.find(b => gap(b) <= 0);
  // Judge timing within the usable arc, including an off-centre pass.
  function arcFor(b, fromX = x, fromY = y) {
    const dx = b.x-fromX, dy = level(b)-fromY, d = Math.hypot(dx, dy);
    const span = Math.acos(Math.min(1, (1 + d*d - b.r*b.r)/(2*d)));
    return { bearing: Math.atan2(dy, dx), span };
  }
  const arc = hit && arcFor(hit);
  const perfect = !!arc && Math.cos(heading-arc.bearing) >= Math.cos(.4*arc.span);
  return { x, y, heading, tip, hit, perfect, level, gap, arcFor };
}

// A press up to 20 ms either side of a real crossing can catch its rim.
// Sample the same orbit and tide. The drawn pose and perfect arc stay exact.
export function plant(run, sample) {
  const { tip, heading, perfect, level, gap } = sample;
  let hit = sample.hit;
  if (!hit) {
    for (const offset of [-.020, .020]) {
      const age = run.age + offset;
      if (age < 0) continue;
      const pad = pose({ ...run, age }).hit;
      if (pad && gap(pad) <= .12) {
        hit = pad;
        break;
      }
    }
  }
  if (!hit) {
    let near;
    for (const b of run.pivot.next) {
      if (gap(b) <= .17 && (!near || gap(b) < gap(near))) near = b;
    }
    let reason = 'Splash!';
    if (near) {
      const target = Math.atan2(level(near)-sample.y, near.x-sample.x);
      reason = run.pivot.turn*Math.sin(target-heading) > 0 ? 'Too early!' : 'Too late!';
    }
    return { ...run, mode: 'miss', near, reason };
  }
  const { course } = run;
  const bearing = Math.atan2(level(hit)-level(run.pivot), hit.x-run.pivot.x);
  return {
    course, pivot: hit, previous: run.pivot, angle: bearing + Math.PI,
    contact: { x: tip.x, dy: tip.y-level(hit), perfect,
      error: Math.atan2(Math.sin(heading-bearing), Math.cos(heading-bearing)) },
    period: course.pace - course.gain * hit.metres / course.length, age: 0, elapsed: run.elapsed+run.age,
    hops: run.hops + 1, perfects: run.perfects + Number(perfect),
    mode: hit === course.end ? 'clear' : 'swing',
  };
}

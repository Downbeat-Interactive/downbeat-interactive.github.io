import { start } from './course.js?v=rotohop-f279ef-c4c4f5';

const key = 'rotostep:endless:best';
// Keep the original numeric distance key readable by older builds.
const best = { metres:0, hops:null, streak:null };
function storage(stat) { return stat === 'metres' ? key : key + ':' + stat; }
for (const stat of Object.keys(best)) {
  try {
    const saved = localStorage.getItem(storage(stat));
    if (saved && Number.isSafeInteger(+saved) && +saved >= 0) best[stat] = +saved;
  } catch { /* session only */ }
}

export function endlessBest() { return best; }

export function recordEndless(run, longest) {
  const values = { metres:run.pivot.metres, hops:run.hops, streak:longest };
  for (const stat of Object.keys(best)) {
    if (best[stat] !== null && best[stat] >= values[stat]) continue;
    best[stat] = values[stat];
    try { localStorage.setItem(storage(stat), String(best[stat])); } catch { /* session only */ }
  }
  return best;
}

function pad(id, x, y, gold = false) {
  const metres = Math.round(5*x);
  const base = Math.max(.29, .40 - metres*.00047);
  const r = gold ? Math.max(.25, base-.095) : base;
  return { id, x, y, metres, r, gold, turn:1, drift:0, next:[] };
}

// Introduce one idea per stretch, then shuffle the full set without
// replacement. Each stretch starts and ends with a straight approach.
const lessons = ['drift','pulse','slide','reverse','dial','spring','switch','chain'];
function phrase(course, random) {
  if (course.lesson < lessons.length) return lessons[course.lesson++];
  if (!course.bag.length) course.bag.push(...lessons, 'fork');
  return course.bag.splice(Math.floor(random()*course.bag.length), 1)[0];
}

function extend(course) {
  function random() {
    course.state = (Math.imul(course.state, 1664525) + 1013904223) >>> 0;
    return course.state / 4294967296;
  }
  const origin = course.tail;
  const sign = random() < .5 ? -1 : 1;
  const level = Math.min(1, origin.metres / 235);
  const angle = sign * (16 + (12 + level*12)*random());
  let pace = 3.04 - level*(.61 + .38*random());
  function step(from, degrees, gold = false) {
    const a = degrees * Math.PI / 180;
    const reach = from.reach || 1;
    const b = pad(++course.serial, from.x+reach*Math.cos(a), from.y+reach*Math.sin(a), gold);
    b.pace = pace;
    from.next.push(b);
    return b;
  }
  let last = origin;
  function stride(degrees = 0, props) {
    last = step(last, degrees);
    if (props) Object.assign(last, props);
    return last;
  }
  function fork(side, gate) {
    const width = gate ? 1.86 : 1.67 + random()*.20;
    const bend = side*Math.acos((width-1)/2)*180/Math.PI;
    const cut = -side*Math.acos(width/2)*180/Math.PI;
    const outer = step(step(last, bend), 0);
    const inner = step(last, cut, true);
    // Three outside strides vs two inside. Credit on entry only.
    inner.skip = 1;
    if (gate) {
      inner.skin = 6;
      inner.gate = gate;
      last.junction = inner;
      last.bypass = [last.next[0]];
    }
    last = step(outer, -bend);
    inner.next.push(last);
    stride();
    return inner;
  }

  if (origin.metres < 75) {
    // Preserve the original opening and its exact sequence of random draws.
    if (course.fork) fork(sign);
    const pairs = origin.id === 0 ? 2 : 1 + Math.floor(3*random());
    for (let i=0; i<pairs; ++i) {
      const tilt = i%2 ? -angle*.68 : angle;
      stride(tilt);
      stride(-tilt);
    }
    course.tail = stride();
    course.fork = !course.fork || random() < .28;
    return;
  }

  const mixed = course.lesson === lessons.length;
  const kind = phrase(course, random);
  // Tighten by distance, never by time spent waiting. Leave enough orbit
  // for the camera to settle even on the fastest first-pass approach.
  const difficulty = Math.min(1, (origin.metres-75)/315);
  pace = 2.70 - .72*difficulty + .20*(random()-.5);
  const bend = sign*(20+random()*14);
  function spring() {
    stride(0, { reach:1.42, r:.34, skin:6 });
    stride(bend*.6, { r:.39 });
  }
  function dial() {
    stride(0, { split:true, axis:0, r:.45, skin:4 });
    stride(bend, { skin:4 });
  }
  function pulse() {
    stride(0, { phase:random(), r:.41, skin:5 });
  }
  function drift() {
    stride(0, { drift:sign*(.10+.07*random()) });
  }
  // A moving anchor never feeds a dial, spring or branching decision.
  // Keep the two neighbours of each dial stationary for its exit preview.
  if (mixed && random() < .65) {
    const extra = [drift, pulse, dial, spring][Math.floor(random()*4)];
    extra();
    stride();
  }
  switch (kind) {
    case 'drift':
      drift();
      stride(bend*.65);
      stride(-bend*.65);
      break;
    case 'pulse':
      pulse();
      stride(bend);
      pulse();
      break;
    case 'slide':
      stride(0, { slide:sign*.48, r:.325, skin:3 });
      stride(sign*14);
      stride(-sign*14);
      break;
    case 'reverse':
      stride(0, { turn:sign });
      stride(-bend, { turn:-sign });
      stride(bend, { turn:sign });
      break;
    case 'dial':
      dial();
      if (mixed) dial();
      break;
    case 'spring':
      spring();
      stride(-bend);
      break;
    case 'switch': {
      const key = step(last, sign*29);
      const free = step(last, -sign*29);
      Object.assign(key, { r:.255, skin:6 });
      free.r = .375;
      // The two approaches turn up to 94 degrees into the outside lane.
      // Slow the joint's outgoing swing so its earliest rim clears the pan.
      last = step(key, -sign*29);
      last.pace = Math.max(2.35, pace);
      free.next.push(last);
      key.key = fork(-sign, 'key');
      break;
    }
    case 'chain': {
      const series = [];
      for (const turn of [-sign,sign,-sign]) {
        series.push(stride(turn === sign ? bend : -bend, { turn, r:.35, skin:6 }));
      }
      // The final approach bends towards the outside lane, away from
      // an acute turn. The locked route is always playable at zero power.
      const gate = fork(-sign, 'rush');
      for (const pad of series) pad.rush = gate;
      break;
    }
    case 'fork':
      fork(sign);
      break;
  }
  course.tail = stride();
}

export function newEndless(seed = Math.floor(Math.random()*4294967296)) {
  const first = pad(0,0,0);
  const run = start({ name:'Endless', endless:true, region:0, first, tail:first,
    seed, state:seed, serial:0, lesson:0, bag:[], pace:3.04, gain:0, length:Infinity, wave:2.1, boost:0 });
  // Do not retain a reference to the head of an ever-growing graph.
  delete run.course.first;
  advanceEndless(run);
  return run;
}

export function advanceEndless(run) {
  const { course, pivot } = run;
  while (course.tail.x - pivot.x < 14) extend(course);
  // Exclude the unfinished tail so it never acquires a finish flag.
  pivot.ahead = new Set(pivot.next);
  for (const rock of pivot.ahead) {
    for (const child of rock.next) if (child !== course.tail) pivot.ahead.add(child);
  }
  // Only resize newly actionable stones. Their painted and physical radius
  // stay fixed for as many revolutions as the player wants to wait.
  course.boost = run.contact?.perfect ? Math.min(.09, course.boost+.06)
    : Math.max(0, course.boost-.045);
  for (const rock of pivot.next) {
    rock.r = Math.min(.48, rock.r + course.boost * (rock.gold ? .65 : 1));
  }
  if (pivot.pace) run.period = pivot.pace;
}

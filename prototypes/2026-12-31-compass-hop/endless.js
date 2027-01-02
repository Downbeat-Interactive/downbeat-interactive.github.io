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

// Every stretch starts on a steady launch and rejoins on a straight.
// Teach the choices in order, then deal a seeded bag without replacement.
// Wait until the existing phone camera has pulled back before a vault.
const lessons = ['fork', 'reverse', 'drift', 'slide', 'dial', 'inside',
  'pulse', 'switch', 'fly', 'rush', 'spring'];
function extend(course) {
  function random() {
    course.state = (Math.imul(course.state, 1664525) + 1013904223) >>> 0;
    return course.state / 4294967296;
  }
  const origin = course.tail;
  const side = random() < .5 ? -1 : 1;
  const level = Math.min(1, origin.metres / 390);
  const pace = 2.95 - .97*level + level*.18*(random()-.5);
  const mixed = course.lesson === lessons.length;
  if (mixed && !course.bag.length) course.bag.push(...lessons);
  const kind = mixed ? course.bag.splice(Math.floor(random()*course.bag.length), 1)[0]
    : lessons[course.lesson++];

  function step(from, degrees, props) {
    const a = degrees * Math.PI / 180;
    const reach = from.reach || 1;
    const b = pad(++course.serial, from.x+reach*Math.cos(a), from.y+reach*Math.sin(a), props?.gold);
    b.pace = pace;
    if (props) Object.assign(b, props);
    from.next.push(b);
    return b;
  }
  let last = origin;
  function stride(degrees = 0, props) {
    last = step(last, degrees, props);
    return last;
  }

  // Two hops across a gap, or three over a fixed bank. Solve the shore
  // from the actual second stride, including the coil and the close turn.
  function fork(sign, cut, props) {
    const launch = last;
    const angle = -sign*cut;
    const inner = step(launch, angle, { gold:!props?.reach, skip:1, turn:-sign, ...props });
    const dy = inner.y-launch.y;
    const width = inner.x-launch.x + Math.sqrt((inner.reach || 1)**2-dy*dy);
    const bend = sign*Math.acos((width-1)/2)*180/Math.PI;
    const outer = step(launch, bend, { turn:sign });
    const bank = step(outer, 0, { turn:sign });
    last = step(bank, -bend, { turn:-sign, r:inner.reach > 1 ? .39 : .35 });
    inner.next.push(last);
    if (inner.gate) {
      launch.junction = inner;
      launch.bypass = [outer];
    }
    if (inner.fly) {
      launch.turn = sign;
      launch.pace = Math.min(2.45, pace);
      launch.flyTo = inner;
    }
    return inner;
  }

  // Both shoulders lead to the same junction. A power lane only
  // earns its shortcut for taking the key or three first passes.
  function junction(charging) {
    const bend = side*(charging ? 37 : 30);
    const lane = [step(last, bend, { turn:side, skin:6, r:.285 })];
    let bank = step(last, -bend, { turn:-side, r:.37 });
    if (charging) {
      lane.push(step(lane[0], 0, { turn:side, skin:6, r:.28 }));
      bank = step(bank, 0, { turn:-side, r:.355 });
    }
    last = step(lane.at(-1), -bend, { r:.34 });
    bank.next.push(last);
    if (charging) {
      last.skin = 6;
      lane.push(last);
      stride();
    }
    const joint = last;
    // The unpowered side always turns straight into the bypass.
    joint.turn = side;
    joint.pace = Math.max(2.45, pace);
    const gate = fork(-side, 22, { skin:6, gate:charging ? 'rush' : 'key' });
    if (charging) {
      for (const pad of lane) pad.rush = gate;
    } else {
      const key = lane[0];
      key.key = gate;
      if (mixed) {
        key.gear = [joint, ...joint.next, joint.bypass[0].next[0], last];
        for (const pad of key.gear) pad.shift = side*.34;
      }
    }
  }

  // Both lanes cost two hops. The tight side turns quickly into the
  // return. Its counterpart offers a wider pad and a longer arc.
  function lanes(sign, pulse) {
    const launch = last;
    const bend = sign*((pulse ? 34 : 30)+random()*6);
    const fast = stride(bend, { turn:sign, r:.30 });
    if (pulse) {
      // Even the trough of the pulse (40% of the shell) leaves a
      // patch wider than a tenth of a second after a long wait.
      launch.pace = Math.max(2.32, pace);
      Object.assign(fast, { phase:random(), r:.44, skin:5 });
    } else if (mixed) fast.tempo = 1.84;
    const wide = step(launch, -bend, { turn:sign, r:.37, pace:Math.min(2.50, pace) });
    if (pulse) wide.drift = -sign*.14;
    wide.next.push(stride(-bend));
  }

  // The first hop is unopposed. Later interludes change the rhythm
  // between decisions without putting a moving source under a dial.
  if (origin.id === 0) stride();
  if (mixed && random() < .6) {
    if (kind !== 'reverse' && kind !== 'pulse' && random() < .65) {
      lanes(-side, random() < .5);
    } else {
      const bend = side*(24 + 14*random());
      stride(-bend, { turn:-side });
      stride(bend, { turn:side });
    }
    stride(0, { turn:side });
  }
  switch (kind) {
    case 'fork':
      fork(side, 24 + random()*8);
      break;
    case 'drift':
      fork(side, 30, { drift:side*(.10+.055*level), r:.30 });
      break;
    case 'reverse':
    case 'pulse':
      lanes(side, kind === 'pulse');
      break;
    case 'slide':
      fork(side, 29, { slide:side*.45, r:.32, skin:3 });
      break;
    case 'dial':
      stride(0, { split:true, axis:0, r:.45, skin:4 });
      fork(side, 30, mixed ? { drift:side*.12, r:.29 } : {});
      break;
    case 'spring':
      fork(side, 43, { reach:1.42, r:.315, skin:6 });
      break;
    case 'inside':
      fork(side, 22, { reach:.74, r:.285, skin:6 });
      break;
    case 'fly':
      fork(side, 28, { fly:-side, r:.33 });
      break;
    case 'switch':
    case 'rush':
      junction(kind === 'rush');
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
  // A gear affects only its own bank. Keep the incoming landing size
  // frozen and give only the now-reachable exits a fresh perfect bonus.
  if (!pivot.gear && !pivot.shift) run.engaged = false;
  run.period = pivot.tempo || pivot.pace || run.period;
  run.exits = pivot.junction && run.power < 3 ? pivot.bypass : pivot.next;
  course.boost = run.contact?.perfect ? Math.min(.09, course.boost+.06)
    : Math.max(0, course.boost-.045);
  for (const b of run.exits) {
    const minimum = b.split ? .35 : b.phase !== undefined ? .365
      : pivot.reach > 1 ? .31 : b.drift || b.slide ? .245 : b.skin === 6 ? .22 : .20;
    b.floor = Math.max(minimum, b.r*.68);
    // Leave a visible gap on both sides of a short stride.
    const cap = b.reach < 1 ? .335 : pivot.reach < 1 ? .385 : .48;
    b.open = b.r = Math.min(cap, b.r + course.boost * (b.gold ? .65 : 1));
  }
}

// All openings are on the forward sweep. Ease down only on the empty
// return arc, so the first pass is full-sized and each later catch has
// a stable rim. The simulation clock stops while the page is hidden.
export function sizeEndless(run) {
  if (run.mode !== 'swing') return;
  const turns = Math.max(0, run.age/run.period - .86);
  const count = Math.floor(turns);
  const t = Math.min(1, (turns-count)/.28);
  const shrink = .06*(count + t*t*(3-2*t));
  for (const b of run.exits) {
    if (!b.fly) b.r = Math.max(b.floor, b.open-shrink);
  }
}

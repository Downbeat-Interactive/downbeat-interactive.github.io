import { start } from './course.js';

const key = 'rotostep:endless:best';
let best = 0;
try {
  const saved = Number(localStorage.getItem(key));
  if (Number.isSafeInteger(saved) && saved > 0) best = saved;
} catch { /* session only */ }

function pad(id, x, y, gold = false) {
  const metres = Math.round(5*x);
  const base = Math.max(.29, .40 - metres*.00047);
  const r = gold ? Math.max(.25, base-.095) : base;
  return { id, x, y, metres, r, gold, turn:1, drift:0, next:[] };
}

// Add a phrase of unit strides. At a fork the two paths meet at exactly
// the same point, so taking gold skips a hop without changing the route.
function extend(course) {
  function random() {
    course.state = (Math.imul(course.state, 1664525) + 1013904223) >>> 0;
    return course.state / 4294967296;
  }
  const origin = course.tail;
  const sign = random() < .5 ? -1 : 1;
  const level = Math.min(1, origin.metres / 235);
  const angle = sign * (16 + (12 + level*12)*random());
  const pace = 3.04 - level*(.61 + .38*random());
  function step(from, degrees, gold = false) {
    const a = degrees * Math.PI / 180;
    const b = pad(++course.serial, from.x+Math.cos(a), from.y+Math.sin(a), gold);
    b.pace = pace;
    from.next.push(b);
    return b;
  }
  let last = origin;
  if (course.fork) {
    // Vary the opening. The longer side adds one straight stride.
    const width = 1.67 + random()*.20;
    const bend = sign*Math.acos((width-1)/2)*180/Math.PI;
    const cut = -sign*Math.acos(width/2)*180/Math.PI;
    const outer = step(step(last, bend), 0);
    const inner = step(last, cut, true);
    last = step(outer, -bend);
    inner.next.push(last);
    // A straight exit keeps the next catch beyond the camera pan on either path.
    last = step(last, 0);
  }
  const pairs = origin.id === 0 ? 2 : 1 + Math.floor(3*random());
  for (let i=0; i<pairs; ++i) {
    const tilt = i%2 ? -angle*.68 : angle;
    last = step(step(last, tilt), -tilt);
  }
  course.tail = step(last, 0);
  course.fork = !course.fork || random() < .28;
}

export function newEndless(seed = Math.floor(Math.random()*4294967296)) {
  const first = pad(0,0,0);
  const run = start({ name:'Endless', endless:true, region:0, first, tail:first,
    seed, state:seed, serial:0, pace:3.04, gain:0, length:Infinity, wave:2.1, boost:0 });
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
  if (pivot.metres > best) {
    best = pivot.metres;
    try { localStorage.setItem(key, String(best)); } catch { /* session only */ }
  }
  return best;
}

export function endlessBest() { return best; }

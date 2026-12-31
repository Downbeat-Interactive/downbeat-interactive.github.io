import { BEAT, END, FORK, LIMIT, yards, yard, signal, step, nextJams } from './yard.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const lever = document.querySelector('#lever');
const action = document.querySelector('#action');
const score = document.querySelector('#score');
const time = document.querySelector('#time');
const result = document.querySelector('#result');
const recap = document.querySelector('#recap');
const transfer = document.querySelector('#transfer');
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');
const warnings = document.querySelector('#warnings');
const hint = document.querySelector('#hint');
const portrait = matchMedia('(max-aspect-ratio: 4/5)');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const W = 1024, H = 552, X = 648, Y = [175, 377], R = 65, PITCH = 202;
const PI = Math.PI, TAU = 2 * PI;
const ink = '#0a1a20', gold = '#ffca54', paper = '#fff3d4', red = '#ff7959';
const colors = { o: '#5be1c6', t: '#ff9554' };
const exits = { o: -57, t: 57 };
const pad = n => String(n).padStart(2, '0');
let state = yard(), phase = 'ready', beat = 0, lastMs = 0, snapped = -Infinity;
let background, frame, index = 0, mirror = false;
const blue = '#80ccff', amber = '#ffb445', yellow = '#ffe34c';
const loops = ['A', 'B'], trim = ['#8bd5ff', '#d0b3ff'], idle = ['#557684', '#736689'];
let predict = true, risk = [null, null];

const routes = new Map();

// Give the tagged rescue car its route for the full two-beat lead.
function nextRoute(state, lane, car) {
  const remaining = car.due - state.tick;
  if (remaining === 1 || state.rescue?.active?.car === car) {
    return car.mark === signal(state, lane) ? { exit: car.mark } : { loop: lane };
  }
  if (state.plan.bridge && car.loop && remaining === state.plan.laps[lane] - FORK + 1) {
    return { fork: true, loop: state.swap ? 1 - lane : lane };
  }
}

// Recompute on decisions and lever changes, never on animation frames.
function readLoops() {
  risk = predict && phase === 'playing' ? nextJams(state) : [null, null];
  const counts = state.tracks.map((t, i) =>
    'Loop ' + loops[i] + ' ' + t.loops + '/' + LIMIT + (risk[i] ? ' will jam next beat.' : '.'));
  if (state.rescue && phase === 'playing') updateDispatch();
  routes.clear();
  const turns = [];
  if (phase === 'playing') state.tracks.forEach((track, lane) => {
    for (const car of track.cars) {
      const route = nextRoute(state, lane, car);
      if (!route) continue;
      routes.set(car, route);
      const where = route.fork ? 'return' : 'exit';
      const dest = route.exit ? 'depot' : 'loop ' + loops[route.loop];
      const tagged = state.rescue?.active?.car === car;
      const lead = tagged ? (car.due - state.tick === 1 ? ' in 1 beat' : ' in 2 beats') : '';
      turns.push(loops[lane] + ' ' + where + ' to ' + dest + lead + '.');
    }
  });
  canvas.setAttribute('aria-label', [state.plan.name + '.', state.plan.hint, ...counts, ...turns].join(' '));
}
function toggleWarnings() {
  if (phase === 'playing') return;
  predict = !predict;
  warnings.setAttribute('aria-pressed', predict);
  warnings.querySelector('strong').textContent = predict ? 'On' : 'Off';
}

// Counterflow has a right-hand shed. Keep the freight marks and labels
// upright in both directions of travel and on the rotated phone board.
function laneView(i, draw) {
  mirror = i === 1 && state.plan.reversed;
  ctx.save();
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  draw(i);
  ctx.restore();
  mirror = false;
}
function face(x, y, draw) {
  at(x, y, 0, () => {
    if (mirror) ctx.scale(-1, 1);
    if (portrait.matches) ctx.rotate(PI / 2);
    draw();
  });
}

function shape(path, fill, stroke, width = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(path); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(path); }
}
function rect(x, y, w, h, r, ...style) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  shape(p, ...style);
}
function disk(x, y, r, ...style) {
  const p = new Path2D();
  p.arc(x, y, r, 0, TAU);
  shape(p, ...style);
}
function line(x, y, a, b, color, width) {
  const p = new Path2D();
  p.moveTo(x, y);
  p.lineTo(a, b);
  shape(p, null, color, width);
}
function at(x, y, angle, draw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  draw();
  ctx.restore();
}
function label(text, x, y, size, color) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 ' + size + 'px Arial,sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
function bolt(x, y) {
  disk(x, y + 1, 5, '#060e12');
  disk(x, y, 4, '#63777a');
  line(x - 2, y + 1, x + 2, y - 1, '#243738', 1.5);
}
function symbol(mark, x, y, size, fill) {
  face(x, y, () => {
    if (mark === 'o') disk(0, 0, size * .9, fill);
    else {
      const p = new Path2D();
      p.moveTo(0, -size);
      p.lineTo(size, .75 * size);
      p.lineTo(-size, .75 * size);
      p.closePath();
      shape(p, fill, fill, 1.8);
    }
  });
}
function stripes(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    line(x + i * 12, y, x + i * 12 + 6, y - 9, color, 6);
  }
}

function rail(p, edge = '#839397') {
  ctx.lineCap = 'butt';
  shape(p, null, '#0d1c21', 29);
  ctx.setLineDash([6, 10]);
  shape(p, null, '#465757', 31);
  ctx.setLineDash([]);
  shape(p, null, edge, 18);
  shape(p, null, '#182a30', 12);
}
function exitPath(y, mark) {
  const p = new Path2D(), end = y + exits[mark];
  p.moveTo(X, y);
  p.bezierCurveTo(X + 80, y, X + 118, end, 843, end);
  p.lineTo(948, end);
  return p;
}

// An oval is two straights plus two semicircles. Cars travel exactly
// one pitch per beat, including on the approach shared by both paths.
function left(lane) {
  return X - (state.plan.laps[lane] * PITCH - TAU * R) / 2;
}
function loopPoint(lane, distance) {
  const dir = lane ? 1 : -1, y = Y[lane], turn = PI * R;
  const edge = left(lane), straight = X - edge;
  if (distance < turn) {
    const a = distance / R;
    return [X + R * Math.sin(a), y + dir * R * (1 - Math.cos(a)), dir * a];
  }
  distance -= turn;
  if (distance < straight) return [X - distance, y + dir * 2 * R, PI];
  distance -= straight;
  if (distance < turn) {
    const a = distance / R;
    return [edge - R * Math.sin(a), y + dir * R * (1 + Math.cos(a)), dir * (PI + a)];
  }
  return [edge + distance - turn, y, 0];
}
// Return tracks join the far approach two pitches before shipping.
// Stagger their bends so opposing cars stay visible over the flyover.
const junction = X + PI * R - FORK * PITCH;
const merge = X - 2 * PITCH;
const bridges = [
  { bend: 1.11, turn: 1.75, points: [
    [junction, 45], [330, 45], [326, 103], [326, 228], [326, 283], [194, 286], [194, 327],
  ] },
  { bend: .91, turn: 1.47, points: [
    [junction, 507], [342, 507], [300, 449], [297, 341], [297, 275], [194, 272], [194, 225],
  ] },
];
function bridgePoint(i, t) {
  const { bend, turn, points } = bridges[i];
  if (t >= turn) {
    const a = (t - turn) / (2 - turn) * PI / 2;
    const dy = 50 * Math.sin(a) - 50;
    return [merge - 50 * Math.cos(a), Y[1 - i] + (i ? -dy : dy), (i ? -1 : 1) * (PI / 2 - a)];
  }
  const [p, a, b, q] = points.slice(t < bend ? 0 : 3);
  const u = t < bend ? t / bend : (t - bend) / (turn - bend), v = 1 - u;
  const pos = k => p[k]*v**3 + 3*a[k]*v*v*u + 3*b[k]*v*u*u + q[k]*u**3;
  const dir = k => (a[k]-p[k])*v*v + 2*(b[k]-a[k])*v*u + (q[k]-b[k])*u*u;
  return [pos(0), pos(1), Math.atan2(dir(1), dir(0))];
}
function returnPath(i, across) {
  const p = new Path2D();
  const [start, a, b, mid, c, d, end] = bridges[i].points;
  p.moveTo(...start);
  if (across) {
    p.bezierCurveTo(...a, ...b, ...mid);
    p.bezierCurveTo(...c, ...d, ...end);
    p.arc(merge, end[1], 50, PI, i ? 3 * PI / 2 : PI / 2, !i);
  } else {
    const dir = i ? 1 : -1;
    p.lineTo(left(i), start[1]);
    p.arc(left(i), Y[i] + dir * R, R, dir * PI / 2, dir * 3 * PI / 2, dir < 0);
  }
  return p;
}
function forkAngle(i, across) {
  return across ? (i ? .82 : -.82) : 0;
}
function returnSwitches() {
  const across = state.swap;
  for (let i = 0; i < 2; i++) {
    const p = returnPath(i, across);
    const [x, y] = bridges[i].points[0];
    shape(p, null, ink, 9);
    shape(p, null, trim[across ? 1 - i : i], 6);
    if (state.plan.dual) {
      disk(x, y, 20, ink, blue, 2);
      at(x, y, forkAngle(i, across), () => {
        line(9, 0, -7, 0, blue, 4);
        chevron(-7, 0, PI, paper);
      });
    }
    const [a, b, angle] = across ? bridgePoint(i, .53) : [x - 90, y, PI];
    chevron(a, b, angle, paper);
  }
}

function chevron(x, y, angle, color) {
  at(x, y, angle, () => {
    line(-4, -6, 3, 0, color, 3);
    line(-4, 6, 3, 0, color, 3);
  });
}
function deck() {
  const floor = ctx.createLinearGradient(0, 0, W, H);
  floor.addColorStop(0, '#344f50');
  floor.addColorStop(1, '#203639');
  rect(2, 2, W - 4, H - 4, 15, floor, '#728887', 3);
  rect(10, 10, W - 20, H - 20, 9, '#203538', '#16282c', 2);
  for (let x = 32; x < W; x += 32) {
    for (let y = 20; y < H - 12; y += 32) disk(x, y, 1.05, '#34494b');
  }
  for (const x of [22, W - 22]) for (const y of [22, H - 22]) bolt(x, y);

  if (state.plan.dual) {
    for (const dx of [-6, 6]) {
      const x = junction + dx;
      line(x, 45, x, 507, ink, 8);
      line(x, 45, x, 507, '#6692ae', 4);
    }
  }
  for (let i = 0; i < 2; i++) laneView(i, () => {
    const y = Y[i];
    const dir = i ? 1 : -1, edge = left(i);
    const loop = new Path2D();
    loop.moveTo(X, y);
    loop.arc(X, y + dir * R, R, -dir * PI / 2, dir * PI / 2, dir < 0);
    if (state.plan.bridge) {
      loop.lineTo(junction, y + dir * 2 * R);
      if (state.plan.dual) rail(returnPath(i, false), idle[i]);
    } else {
      loop.lineTo(edge, y + dir * 2 * R);
      loop.arc(edge, y + dir * R, R, dir * PI / 2, dir * 3 * PI / 2, dir < 0);
    }
    rail(loop, trim[i]);
    const track = new Path2D();
    track.moveTo(29, y);
    track.lineTo(X, y);
    rail(track);
    // A dotted trace marks the part the return shares with fresh freight.
    ctx.setLineDash([9, 10]);
    line(edge, y, X, y, trim[i], 4);
    ctx.setLineDash([]);
    for (const m of ['o', 't']) rail(exitPath(y, m));
    ctx.lineCap = 'round';
    for (const x of [124, 230, 364, 521]) chevron(x, y, 0, '#839896');
    for (const x of state.plan.bridge ? [X - 35] : [edge + 35, X - 35]) chevron(x, y + dir * R * 2, PI, '#93a39b');

    // The arrival sheds and signal rods make both sources and linkage visible.
    rect(22, y - 37, 56, 78, 7, '#0d2023', '#101c1d', 5);
    rect(24, y - 37, 51, 72, 5, '#435b5e', '#829392', 2);
    rect(47, y - 24, 30, 48, 4, '#0b191d');
    for (const dy of [-26, 24]) line(28, y + dy, 43, y + dy, '#27383a', 4);
    stripes(30, y + 5, 3, '#e5b354');
    for (const x of [X - 9, X + 9]) {
      const end = state.plan.reversed ? x - X + W / 2 : x;
      line(x, y, end, H / 2, '#09181c', 11);
      line(x, y, end, H / 2, '#87928c', 6);
      line(x - 1, y, end - 1, H / 2, '#c0c7b4', 2);
    }
  });
  if (state.plan.bridge) {
    ctx.lineCap = 'butt';
    for (let i = 0; i < 2; i++) {
      const p = returnPath(i, true);
      shape(p, null, '#0b1d21', 39);
      rail(p, (state.plan.dual ? idle : trim)[1 - i]);
    }
    ctx.lineCap = 'round';
  }
}

function tag(i, x, y, size) {
  const tone = trim[i];
  rect(x - size / 2, y - size / 2, size, size, 6, tone, ink, 3);
  label(loops[i], x, y + 1, size * .69, ink);
}

const warningSign = new Path2D('M -20 14 L -2 -18 Q 0 -22 2 -18 L 20 14 Q 22 18 18 18 L -18 18 Q -22 18 -20 14 Z');
function carriage(mark, x, y, angle, lane, warning) {
  const color = colors[mark];
  at(x, y, angle, () => {
    rect(-31, -19, 62, 42, 6, '#060f12b0');
    for (const cx of [-19, 9]) {
      rect(cx, -25, 11, 50, 3, '#10191a', '#7b8988', 1.2);
    }
    rect(-34, -6, 68, 12, 2, '#969f99', ink, 2);
    rect(-29, -21, 58, 42, 5, color, ink, 3);
    rect(-25, -18, 50, 36, 3, null, '#ffffff73', 1.6);
    for (const dx of [-20, 20]) line(dx, -14, dx, 14, '#13252975', 3);
    if (lane != null) rect(-32, -24, 64, 48, 7, null, trim[lane], 3);
    if (warning) rect(-35, -27, 70, 54, 9, null, yellow, 4);
  });
  symbol(mark, x, y, 13, '#12232a');
  const dx = Math.cos(angle), dy = Math.sin(angle);
  if (lane != null) face(x - 34 * dx, y - 34 * dy, () => tag(lane, 0, 0, 30));
  if (warning) face(x - 73 * dx, y - 73 * dy, () => {
    // Keep the freight symbol clear. Only the glow breathes.
    const pulse = quiet.matches ? 0 : (1 - Math.cos(beat * TAU)) / 2;
    disk(0, 0, 22 + 8 * pulse, 'rgba(255,227,76,' + (.12 + .28 * pulse) + ')');
    shape(warningSign, yellow, ink, 3);
    label('!', 0, 4, 27, ink);
  });
}

function depot(i, mark, pulse) {
  const y = Y[i] + exits[mark], x = 938;
  const color = colors[mark], live = signal(state, i) === mark;
  const trim = live ? color : '#7c8c89';
  if (live) {
    const p = exitPath(Y[i], mark);
    shape(p, null, color + '28', 26);
    shape(p, null, color, 5);
    chevron(855, y, 0, paper);
  }
  rect(x - 43, y - 35, 86, 75, 9, '#0b191d', '#101d20', 5);
  rect(x - 42, y - 36, 84, 70, 8, live ? color : '#32474a', trim, 3);
  rect(x - 36, y - 30, 72, 58, 5, null, '#101e235e', 2);
  for (const dx of [-29, 29]) for (const dy of [-22, 20]) {
    disk(x + dx, y + dy, 2, '#17292d');
  }
  symbol(mark, x, y, 19, live ? ink : color);
  if (pulse > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pulse * 4);
    rect(x - 47, y - 41, 94, 80, 11, null, paper, 6 * pulse);
    face(x, y, () => {
      rect(-29, -22, 58, 44, 5, ink);
      label('+1', 0, 1, 27, paper);
    });
    ctx.restore();
  }
}

function counter(i, count, rejected) {
  const x = state.plan.bridge ? 558 : (left(i) + X) / 2, y = Y[i] + (i ? R : -R);
  const full = count >= LIMIT, close = count === LIMIT - 1;
  const accent = full ? red : close ? amber : trim[i];
  const up = portrait.matches;
  face(x, y, () => {
    const w = up ? 72 : 172, h = up ? 126 : 54;
    const edge = risk[i] ? yellow : accent;
    rect(-w / 2, -h / 2, w, h, 9, full ? '#482626' : close ? '#392d20' : '#14282b',
      count || risk[i] ? edge : '#506c72', risk[i] ? 5 : close || rejected ? 3 : 2);
    tag(i, up ? 0 : -60, up ? -38 : 0, 35);
    if (full) label('JAM', up ? 0 : -6, 2, up ? 21 : 19, red);
    else for (let n = 0; n < LIMIT; n++) {
      rect((up ? -26 : -31) + n * 18, -10, 14, 21, 3, count > n ? accent : '#3d5355');
    }
    label(count + '/' + LIMIT, up ? 0 : 51, up ? 36 : 2, 26, count ? accent : '#b5cbc9');
  });
}

function points(i, snap) {
  const y = Y[i], mark = signal(state, i), color = colors[mark];
  const sign = mark === 'o' ? -1 : 1;
  const offset = 7 * sign * (1 - snap * 2);
  for (const s of [-1, 1]) {
    const dy = (i ? -47 : 47) + offset * s;
    const dx = state.plan.reversed ? -136 * Math.abs(dy) / 101 : 0;
    rect(X + dx + 9 * s - 6, y + dy - 6, 12, 12, 2, gold, ink, 2);
  }
  disk(X, y, 29 + snap * 4, ink, '#819590', 2);
  disk(X, y, 22, color, '#102226', 2);
  symbol(mark, X, y, 12, ink);
  line(X + 23, y, X + 53, y + offset, color, 7);
  disk(X + 53, y + offset, 4, paper);
}

// Retain the last throw for one beat. A car already past the points
// finishes its trip to its chosen depot even if the lever flips.
function outbound(y, mark, t) {
  const d = exits[mark];
  if (t < .68) {
    const b = t / .68, a = 1 - b;
    return [X + 240 * a * a * b + 354 * a * b * b + (843 - X) * b ** 3,
      y + d * b * b * (3 - 2 * b), Math.atan2(d * 6 * a * b, 195)];
  }
  return [843 + (938 - 843) * (t - .68) / .32, y + d, 0];
}

// The rear square shows the current loop. The front arrow shows the next route.
const toDepot = new Path2D('M-17 -6 H0 V-15 L20 0 L0 15 V6 H-17 Z');
const toLoop = new Path2D('M-18 -14 H4 V-22 L24 0 L4 22 V14 H-18 Z');
function routeArrow(i, car, x, y) {
  const route = routes.get(car);
  if (!route) return;
  const { exit, loop, fork } = route;
  const cx = x + (fork ? -44 : 44);
  const angle = exit ? outbound(Y[i], exit, .34)[2]
    : fork ? PI + forkAngle(i, loop !== i) : loopPoint(i, PI * R / 2)[2];
  // Skirt the signal face as the nose reaches it.
  const near = Math.max(0, 1 - Math.abs(cx - (fork ? junction : X)) / 64);
  const cy = y + (i ? -1 : 1) * (fork ? 26 : 31) * Math.sin(near * PI / 2);
  at(cx, cy, angle, () => {
    ctx.scale(.87, .87);
    const path = exit ? toDepot : toLoop;
    shape(path, null, ink, 7);
    shape(path, exit ? colors[exit] : trim[loop]);
  });
  if (!exit) {
    face(cx - 4 * Math.cos(angle), cy - 4 * Math.sin(angle), () => label(loops[loop], 0, 1, 19, ink));
  }
}

// Three waiting-room portraits double as the rescue record. The person
// on the line leaves a countdown in their seat until the switch samples.
const rose = '#ff8db0', mint = '#91ffbf';
const people = [
  { name: 'Chef Gus', skin: '#edac73', coat: paper, cheer: 'Pie’s on me!' },
  { name: 'Mina', skin: '#a95f41', coat: '#6eead8', cheer: 'I can fix that!' },
  { name: 'King Leo', skin: '#ffcca0', coat: '#bc9cff', cheer: 'I knight thee!' },
];
function portraitOf(slot, waving, saved) {
  const { skin, coat } = people[slot];
  const hair = ['#452e2e', '#271f35', '#f9e1bd'][slot];
  if (waving) for (const s of [-1, 1]) {
    const lift = quiet.matches ? 0 : s * Math.sin(beat * TAU) * 5;
    line(s * 15, 20, s * 30, lift, ink, 13);
    line(s * 15, 20, s * 30, lift, coat, 8);
    disk(s * 30, lift, 5, skin, ink, 2);
  }
  rect(-21, 12, 42, 19, 9, coat, ink, 3);
  if (!slot) rect(-8, 18, 16, 7, 3, '#bd423f');
  if (slot === 1) for (const s of [-1, 1]) {
    disk(s * 17, -17, 11, hair, ink, 3);
    disk(s * 14, -13, 6, gold);
    line(s * 12, 18, s * 9, 29, '#155066', 6);
  }
  disk(0, 0, 22, hair, ink, 3);
  rect(-18, -12, 36, 30, 12, skin);
  if (slot === 0) {
    for (const s of [-1, 1]) disk(10 * s, -20, 10, '#fffdf2', ink, 2);
    disk(0, -25, 11, '#fffdf2', ink, 2);
    rect(-16, -24, 32, 14, 4, '#fffdf2');
    line(-15, -12, 15, -12, '#b1c9cc', 3);
    for (const s of [-1, 1]) line(3 * s, 6, 10 * s, 8, hair, 6);
  } else if (slot === 1) {
    for (const s of [-1, 1]) disk(s * 8, -1, 7, '#ffeabe', ink, 3);
    line(-16, -12, 16, -12, gold, 4);
  } else {
    shape(new Path2D('M-17 -11 L-22 -30 L-9 -22 L0 -35 L9 -22 L22 -30 L17 -11 Z'), gold, ink, 3);
    disk(0, -20, 4.5, '#cf3154');
    for (const s of [-1, 1]) disk(11 * s, 12, 8, hair);
  }
  for (const s of [-1, 1]) {
    if (saved) line(6 * s, -1, 10 * s, -2, ink, 3);
    else disk(8 * s, -1, 2.8, ink);
  }
  const y = slot ? 9 : 12;
  if (waving) disk(0, y, 4.5, ink);
  else {
    line(-4, y, 0, y + 2, ink, 2.5);
    line(0, y + 2, 4, y, ink, 2.5);
  }
}

function rescueBoard({ active, outcomes }) {
  line(144, 276, 388, 276, ink, 13);
  line(144, 276, 388, 276, '#556b6c', 5);
  people.forEach((person, slot) => face(144 + 122 * slot, 276, () => {
    const outcome = outcomes[slot], away = active?.slot === slot;
    const color = away ? rose : !outcome ? '#6c8583' : outcome.saved ? mint : red;
    disk(0, 0, 45, ink);
    disk(0, 0, 40, away ? '#4a2138' : '#14282b', color, away || outcome ? 4 : 2);
    if (away) {
      const left = active.due - state.tick;
      label(left, 0, -8, 43, paper);
      label(left === 1 ? 'BEAT' : 'BEATS', 0, 20, 16, rose);
      return;
    }
    if (outcome && !outcome.saved) ctx.globalAlpha = .48;
    portraitOf(slot, false, outcome?.saved);
    ctx.globalAlpha = 1;
    if (outcome) {
      disk(30, 24, 17, color, ink, 3);
      shape(new Path2D(outcome.saved ? 'M22 23L28 29L38 18' : 'M24 18L36 30M24 30L36 18'), null, ink, 5);
    }
  }));
  if (active) {
    const { lane, slot, car } = active;
    face(841, Y[lane] + exits[car.mark], () => {
      disk(0, 0, 43, '#4a2138', ink, 9);
      disk(0, 0, 42, null, rose, 5);
      portraitOf(slot, true, false);
    });
  }
}

function trainName(lane, car) {
  return loops[lane] + (car.mark === 'o' ? ' circle' : ' triangle');
}

function updateDispatch() {
  const { active, outcomes } = state.rescue;
  let message = state.plan.hint, color = '';
  if (active) {
    const { car, lane, due, slot } = active;
    const left = due - state.tick, danger = car.mark === signal(state, lane);
    const paired = state.tracks[1 - lane].cars.some(c => c.due === due && c.mark === car.mark);
    message = people[slot].name + ' · ' + left + (left === 1 ? ' beat' : ' beats') + ' · ' +
      trainName(lane, car) + (danger ? ' → occupied exit!' : paired ? ' → both cars loop' : ' → loop ' + loops[lane]);
    color = danger ? rose : mint;
  } else {
    outcomes.forEach(({ at, saved, lane, car }, slot) => {
      const person = people[slot], age = state.tick - at;
      if (age < 2) {
        message = person.name + (saved ? ' saved! “' + person.cheer + '”' : ' jumped clear. Rescue missed.');
        color = saved ? mint : red;
      } else if (saved && age === state.plan.laps[lane] - 1) {
        message = person.name + ' safe · ' + trainName(lane, car) + ' coming back';
      } else if (saved && age === state.plan.laps[lane] && state.tracks[lane].last.recovered) {
        message = trainName(lane, car) + ' shipped · loop slot freed';
        color = mint;
      }
    });
  }
  if (message !== hint.textContent) hint.textContent = message;
  hint.style.color = color;
}

function paint(now) {
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(background, 0, 0);
  ctx.restore();
  const snap = quiet.matches ? 0 : Math.max(0, 1 - (now - snapped) / 115);
  if (state.plan.bridge) returnSwitches();
  state.tracks.forEach((track, i) => laneView(i, () => {
    const y = Y[i], event = track.last;
    const age = event ? beat - event.at : Infinity;
    for (const mark of ['o', 't']) {
      const flash = event?.sent && event.mark === mark && age >= .68;
      depot(i, mark, flash ? Math.max(0, (1 - age) / .32) : 0);
    }
    points(i, snap);
    counter(i, track.loops, !event?.sent && age < .65);
    if (event?.sent && age < .68) carriage(event.mark, ...outbound(y, event.mark, age / .68));
    // Leave the jam and both signals visible while the last shipment lands.
    const travel = phase === 'done' ? Math.min(beat, state.tick + .55) : beat;
    for (const car of track.cars) {
      const remaining = car.due - travel;
      let position;
      if (!car.loop || (car.from !== i && remaining <= 2)) position = [X - remaining * PITCH, y, 0];
      else if (car.from !== i) position = bridgePoint(car.from, 4 - remaining);
      else position = loopPoint(i, (state.plan.laps[i] - remaining) * PITCH);
      if (state.rescue?.active?.car === car) {
        at(...position, () => rect(-36, -29, 72, 58, 9, null, rose, 5));
      } else if (state.rescue?.outcomes.some(r => r.car === car && state.tick < r.at + state.plan.laps[i])) {
        at(...position, () => rect(-35, -27, 70, 54, 9, null, mint, 3));
      }
      carriage(car.mark, ...position, car.loop ? i : null, risk.some(cars => cars?.includes(car)));
      routeArrow(i, car, position[0], position[1]);
    }
    if (!event?.sent && age < .42) {
      disk(X, y, 31 + (quiet.matches ? 0 : age * 28), null, track.loops >= LIMIT ? red : gold, 4 - 8 * age);
    }
  }));
  if (state.rescue) rescueBoard(state.rescue);
}

function resize() {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  const up = portrait.matches;
  ctx.scale(canvas.width / (up ? H : W), canvas.height / (up ? W : H));
  if (up) { ctx.translate(0, W); ctx.rotate(-PI / 2); }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  deck();
  background = document.createElement('canvas');
  background.width = canvas.width;
  background.height = canvas.height;
  background.getContext('2d').drawImage(canvas, 0, 0);
  paint(performance.now());
}

function status() {
  const elapsed = phase === 'done' ? state.tick : beat;
  const remaining = Math.ceil((END - elapsed) * BEAT);
  const clock = Math.floor(remaining / 60) + ':' + pad(remaining % 60);
  if (time.textContent !== clock) time.textContent = clock;
  if (score.textContent !== pad(state.score)) score.textContent = pad(state.score);
}

function controls() {
  const { plan } = state;
  prev.disabled = next.disabled = phase === 'playing';
  warnings.hidden = phase === 'playing';
  transfer.disabled = phase === 'done';
  transfer.setAttribute('aria-pressed', state.swap);
  action.textContent = phase === 'ready' ? 'Start' : phase === 'done' ? 'Retry' : plan.dual ? 'Space' : 'Flip';
  document.querySelector('#space').hidden = plan.dual || phase === 'done';
  hint.hidden = phase === 'done';
  recap.hidden = phase !== 'done';
  lever.dataset.pick = state.pick;
}

function select(delta) {
  cancelAnimationFrame(frame);
  index = (index + delta + yards.length) % yards.length;
  state = yard(index);
  phase = 'ready';
  beat = 0;
  snapped = -Infinity;
  result.textContent = '';
  const { plan } = state;
  canvas.parentElement.className = plan.reversed ? 'reverse' : plan.dual ? 'dual' : '';
  document.querySelector('#position').textContent = (index + 1) + ' / ' + yards.length;
  document.querySelector('#title').textContent = plan.name;
  document.querySelector('#total').textContent = '/' + plan.total;
  transfer.hidden = !plan.dual;
  hint.textContent = plan.hint;
  hint.style.color = '';
  hint.setAttribute('aria-live', state.rescue ? 'polite' : 'off');
  readLoops();
  controls();
  status();
  resize();
}

function finish() {
  phase = 'done';
  controls();
  const jam = state.jam >= 0;
  if (state.rescue) {
    const calls = state.rescue.outcomes.filter(Boolean);
    const saved = calls.filter(call => call.saved).length, missed = calls.length - saved;
    const shipped = state.score === state.plan.total;
    result.classList.toggle('bad', jam || !!missed);
    const title = jam ? 'Jammed' : !shipped ? 'Shift over' : saved === people.length ? 'Perfect shift!' : 'All shipped';
    result.textContent = title + ' · ' + saved + '\u00a0saved' + (missed ? ' · ' + missed + '\u00a0missed' : '');
    return;
  }
  result.classList.toggle('bad', jam);
  result.textContent = jam ? 'Yard jammed' : state.score === state.plan.total ? 'All shipped!' : 'Shift over';
}

function advance(now) {
  if (document.hidden || now < lastMs) return;
  beat += (now - lastMs) / (BEAT * 1000);
  lastMs = now;
  while (phase === 'playing' && state.tick + 1 <= beat) {
    step(state);
    if (state.jam >= 0 || state.tick >= END || state.score === state.plan.total) finish();
    readLoops();
  }
  if (phase === 'done') beat = Math.min(beat, state.tick + 1);
  status();
}

function animate(now) {
  if (phase === 'ready' || document.hidden) return;
  advance(now);
  paint(now);
  if (phase === 'playing' || beat < state.tick + 1) frame = requestAnimationFrame(animate);
}

function pull() {
  const now = performance.now();
  if (phase === 'playing') {
    advance(now);
    if (phase === 'done') return;
  } else {
    cancelAnimationFrame(frame);
    const preset = phase === 'ready' && state.swap;
    state = yard(index);
    if (preset) state.swap = true;
    beat = 0;
    phase = 'playing';
    lastMs = now;
    result.textContent = '';
    status();
    frame = requestAnimationFrame(animate);
  }
  state.pick = state.pick === 't' ? 'o' : 't';
  controls();
  readLoops();
  snapped = now;
  paint(now);
}

function switchReturns() {
  if (!state.plan.dual || phase === 'done') return;
  const now = performance.now();
  if (phase === 'playing') advance(now);
  if (phase === 'done') return;
  state.swap = !state.swap;
  transfer.setAttribute('aria-pressed', state.swap);
  readLoops();
  paint(now);
}

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  let command;
  if (event.code === 'Space') command = pull;
  else if (event.code === 'KeyW' && phase !== 'playing') command = toggleWarnings;
  else if (event.key === 'Escape') command = () => select(0);
  else if (event.key === 'Enter' && state.plan.dual &&
    (phase === 'playing' || event.target === document.body || event.target === transfer)) command = switchReturns;
  else if (phase !== 'playing' && event.key === 'ArrowRight') command = () => select(1);
  else if (phase !== 'playing' && event.key === 'ArrowLeft') command = () => select(-1);
  else return;
  event.preventDefault();
  if (!event.repeat) command();
});
warnings.addEventListener('click', toggleWarnings);
lever.addEventListener('click', pull);
transfer.addEventListener('click', switchReturns);
prev.addEventListener('click', () => select(-1));
next.addEventListener('click', () => select(1));
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame);
  if (!document.hidden && phase !== 'ready') {
    lastMs = performance.now();
    frame = requestAnimationFrame(animate);
  }
});
new ResizeObserver(resize).observe(canvas);
select(-1);

import { BEAT, END, LAPS, LIMIT, TOTAL, yard, step } from './yard.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const lever = document.querySelector('#lever');
const action = document.querySelector('#action');
const score = document.querySelector('#score');
const time = document.querySelector('#time');
const result = document.querySelector('#result');
const portrait = matchMedia('(max-aspect-ratio: 4/5)');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const W = 1024, H = 552, X = 648, Y = [175, 377], R = 65, PITCH = 202;
const PI = Math.PI, TAU = 2 * PI;
const ink = '#0a1a20', gold = '#ffca54', paper = '#fff3d4', red = '#ff7959';
const colors = { o: '#5be1c6', t: '#ff9554' };
const exits = { o: -57, t: 57 };
const pad = n => String(n).padStart(2, '0');
let state = yard(), phase = 'ready', beat = 0, lastMs = 0, snapped = -Infinity;
let background, frame;
document.querySelector('#total').textContent = '/' + TOTAL;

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
  at(x, y, portrait.matches ? PI / 2 : 0, () => {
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

function rail(p) {
  ctx.lineCap = 'butt';
  shape(p, null, '#0d1c21', 29);
  ctx.setLineDash([6, 10]);
  shape(p, null, '#465757', 31);
  ctx.setLineDash([]);
  shape(p, null, '#839397', 18);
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
  return X - (LAPS[lane] * PITCH - TAU * R) / 2;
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

  for (const [i, y] of Y.entries()) {
    const dir = i ? 1 : -1, edge = left(i);
    const loop = new Path2D();
    loop.moveTo(X, y);
    loop.arc(X, y + dir * R, R, -dir * PI / 2, dir * PI / 2, dir < 0);
    loop.lineTo(edge, y + dir * 2 * R);
    loop.arc(edge, y + dir * R, R, dir * PI / 2, dir * 3 * PI / 2, dir < 0);
    rail(loop);
    const track = new Path2D();
    track.moveTo(29, y);
    track.lineTo(X, y);
    rail(track);
    for (const m of ['o', 't']) rail(exitPath(y, m));
    ctx.lineCap = 'round';
    for (const x of [124, 230, 364, 521]) chevron(x, y, 0, '#839896');
    for (const x of [edge + 35, X - 35]) chevron(x, y + dir * R * 2, PI, '#93a39b');

    // The arrival sheds and signal rods make both sources and linkage visible.
    rect(22, y - 37, 56, 78, 7, '#0d2023', '#101c1d', 5);
    rect(24, y - 37, 51, 72, 5, '#435b5e', '#829392', 2);
    rect(47, y - 24, 30, 48, 4, '#0b191d');
    for (const dy of [-26, 24]) line(28, y + dy, 43, y + dy, '#27383a', 4);
    stripes(30, y + 5, 3, '#e5b354');
    for (const x of [X - 9, X + 9]) {
      line(x, y, x, H / 2, '#09181c', 11);
      line(x, y, x, H / 2, '#87928c', 6);
      line(x - 1, y, x - 1, H / 2, '#c0c7b4', 2);
    }
  }
}

function carriage(mark, x, y, angle, looping) {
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
    if (looping) {
      rect(-29, -16, 8, 32, 2, ink);
      for (const dy of [-9, 0, 9]) line(-27, dy + 2, -23, dy - 2, gold, 2.5);
    }
  });
  symbol(mark, x, y, 13, '#12232a');
}

function depot(i, mark, pulse) {
  const y = Y[i] + exits[mark], x = 938;
  const color = colors[mark], live = state.pick === mark;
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
    at(x, y, portrait.matches ? PI / 2 : 0, () => {
      rect(-29, -22, 58, 44, 5, ink);
      label('+1', 0, 1, 27, paper);
    });
    ctx.restore();
  }
}

function counter(i, count, rejected) {
  const x = (left(i) + X) / 2, y = Y[i] + (i ? R : -R);
  const warning = count >= LIMIT - 1;
  const accent = warning ? red : count ? gold : '#b1c5c1';
  at(x, y, portrait.matches ? PI / 2 : 0, () => {
    const up = portrait.matches;
    const w = up ? 78 : 170, h = up ? 112 : 50;
    rect(-w / 2, -h / 2, w, h, 8, '#14282b', warning || rejected ? accent : '#476063', 2);
    label(count === LIMIT ? 'JAM' : 'LOOP', up ? 0 : -51, up ? -32 : 2, up ? 19 : 16, accent);
    for (let n = 0; n < LIMIT; n++) {
      rect((up ? -23 : -18) + n * 17, -8, 12, 17, 2, count > n ? accent : '#364e51');
    }
    label(count + '/' + LIMIT, up ? 0 : 58, up ? 32 : 2, up ? 25 : 20, accent);
  });
}

function points(i, snap) {
  const y = Y[i], color = colors[state.pick];
  const sign = state.pick === 'o' ? -1 : 1;
  const offset = 7 * sign * (1 - snap * 2);
  for (const s of [-1, 1]) {
    rect(X + 9 * s - 6, y + (i ? -52 : 41) + offset * s, 12, 12, 2, gold, ink, 2);
  }
  disk(X, y, 29 + snap * 4, ink, '#819590', 2);
  disk(X, y, 22, color, '#102226', 2);
  symbol(state.pick, X, y, 12, ink);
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

function paint(now) {
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(background, 0, 0);
  ctx.restore();
  const snap = quiet.matches ? 0 : Math.max(0, 1 - (now - snapped) / 115);
  for (const [i, track] of state.tracks.entries()) {
    const y = Y[i], event = track.last;
    const age = event ? beat - event.at : Infinity;
    for (const mark of ['o', 't']) {
      const flash = event?.sent && event.mark === mark && age >= .68;
      depot(i, mark, flash ? Math.max(0, (1 - age) / .32) : 0);
    }
    points(i, snap);
    counter(i, track.loops, !event?.sent && age < .65);
    if (event?.sent && age < .68) carriage(event.mark, ...outbound(y, event.mark, age / .68), false);
    // Leave the jam and both signals visible while the last shipment lands.
    const travel = phase === 'done' ? Math.min(beat, state.tick + .55) : beat;
    for (const car of track.cars) {
      const remaining = car.due - travel;
      const position = car.loop
        ? loopPoint(i, (LAPS[i] - remaining) * PITCH)
        : [X - remaining * PITCH, y, 0];
      carriage(car.mark, ...position, car.loop);
    }
    if (!event?.sent && age < .42) {
      disk(X, y, 31 + (quiet.matches ? 0 : age * 28), null, track.loops >= 2 ? red : gold, 4 - 8 * age);
    }
  }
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

function finish() {
  phase = 'done';
  action.textContent = 'Retry';
  const jam = state.jam >= 0;
  result.classList.toggle('bad', jam);
  result.textContent = jam ? 'Yard jammed' : state.score === TOTAL ? 'All shipped!' : 'Shift over';
}

function advance(now) {
  if (document.hidden || now < lastMs) return;
  beat += (now - lastMs) / (BEAT * 1000);
  lastMs = now;
  while (phase === 'playing' && state.tick + 1 <= beat) {
    step(state);
    if (state.jam >= 0 || state.tick >= END || state.score === TOTAL) finish();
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
    state = yard();
    beat = 0;
    phase = 'playing';
    lastMs = now;
    result.textContent = '';
    action.textContent = 'Flip';
    status();
    frame = requestAnimationFrame(animate);
  }
  state.pick = state.pick === 't' ? 'o' : 't';
  lever.dataset.pick = state.pick;
  snapped = now;
  paint(now);
}

window.addEventListener('keydown', event => {
  if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  if (!event.repeat) pull();
});
lever.addEventListener('click', pull);
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(frame);
  if (!document.hidden && phase !== 'ready') {
    lastMs = performance.now();
    frame = requestAnimationFrame(animate);
  }
});
new ResizeObserver(resize).observe(canvas);
resize();

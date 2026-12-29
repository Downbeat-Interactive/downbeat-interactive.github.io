import { enableSounds, unlock, play, setMusicTension } from './sound.js';

const main = document.querySelector('main');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const score = document.querySelector('#score');
const time = document.querySelector('#time');
const finish = document.querySelector('#finish');
const retry = document.querySelector('#retry');
const copy = document.querySelector('#copy');
const summary = document.querySelector('#summary');
const cue = document.querySelector('#cue span');
const params = new URLSearchParams(location.search);
const survival = params.get('survival') === '1' ||
  (params.get('hazards') !== '1' && params.get('classic') !== '1');
const single = !survival && params.get('hazards') === '1';
const variant = survival || single;
const touchCue = variant ? 'Tap to boost · Drag to redirect' : cue.textContent;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const R = 10, STAR = 25, DURATION = survival ? 30 : 45, SPEED = 222;
const DANGER = 20, PATROL = 40, BONUS = 3, COST = 2, CAP = 40;
const START_SPEED = 12, MAX_SPEED = 60, EASE_SECONDS = 3;
const hazards = [];
if (variant) {
  enableSounds();
  const instructions = document.querySelector('#instructions');
  if (survival) instructions.textContent = instructions.textContent.replace('in 45 seconds',
    'before time runs out. The first star starts the 30-second clock. Each later star adds three seconds, up to 40');
  else instructions.textContent += ' The first star starts the clock.';
  instructions.textContent += ' Tap to boost straight ahead. Each red X costs two seconds. Tap the title or press M to mute.';
}
const PICKUP_TIME = .56, BURST_LIMIT = 8;
const mint = '#56ffdb', gold = '#fff364';
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const digits = n => String(n).padStart(2, '0');
let width = 360, height = 552;
let ball, target, points, remaining, running, bar, drag, aim;
let boostUntil, power, nextEntry;
const mode = survival ? 'Survival' : single ? 'Hazard' : 'Classic';
let bestScores = [], runs = 0;
let activeSeconds, hazardHits, input;
let trail = [], effects = [], lastFrame, clock = 0, pressure = 0;

// Rotate the same court for wide screens. Resizing never starts a fresh round.
function fit() {
  const gap = parseFloat(getComputedStyle(main).gap);
  const free = main.clientHeight - document.querySelector('header').offsetHeight -
    cue.parentElement.offsetHeight - 2 * gap;
  if ((main.clientWidth > free) !== (width > height)) {
    [width, height] = [height, width];
    for (const p of [ball, target, bar, ...trail, ...effects]) {
      if (!p) continue;
      [p.x, p.y] = [p.y, p.x];
      if ('vx' in p) [p.vx, p.vy] = [p.vy, p.vx];
    }
    for (const e of effects) if (e.line) e.line = null;
    drag = aim = null;
  }
  const scale = Math.max(.1, Math.min(main.clientWidth / width, free / height, 2.25));
  main.style.setProperty('--width', scale * width + 'px');
  main.style.setProperty('--height', scale * height + 'px');
  main.style.setProperty('--dot', scale * 18 + 'px');
  const pixels = scale * Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * pixels);
  canvas.height = Math.round(height * pixels);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  if (remaining === 0) draw();
}

function reset() {
  const dx = width - 2 * R, dy = height - 2 * R;
  const diagonal = Math.hypot(dx, dy);
  // The opening orbit misses the center. A horizontal or vertical bank can break it.
  ball = { x: R + dx * .22, y: R + dy * .72, vx: dx / diagonal, vy: dy / diagonal };
  target = { x: width / 2, y: height / 2 };
  hazards.length = 0;
  nextEntry = 0;
  boostUntil = -1;
  power = pressure = 0;
  points = activeSeconds = hazardHits = 0;
  input = 'keyboard';
  remaining = DURATION;
  running = false;
  drag = bar = aim = null;
  effects = [];
  trail = [];
  score.textContent = '00';
  time.textContent = '0:' + DURATION;
  if (variant) {
    delete document.body.dataset.clock;
    for (const animation of time.getAnimations()) animation.cancel();
  }
  finish.hidden = true;
  cue.textContent = touchCue;
  lastFrame = null;
  requestAnimationFrame(frame);
}

// Patrols run along the short axis and rotate with the court.
const along = p => width < height ? p.x : p.y;
const across = p => width < height ? p.y : p.x;

const court = (u, v) => width < height ? { x: u, y: v } : { x: v, y: u };
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tau = 2 * Math.PI;

// Work in court coordinates, so a resize rotates the entire route with the ball.
function loop(lane, d, orientation = d) {
  if (lane === 138) {
    // Four straight legs, with a slow rocking rotation independent of the corners.
    const triangle = n => Math.abs(((n % 4 + 4) % 4) - 2) - 1;
    const u = 84 * triangle(d / 100), v = 54 * triangle(d / 100 - 1);
    const a = .36 * Math.sin(orientation / 230);
    return court(143 + u * Math.cos(a) - v * Math.sin(a), 102 + u * Math.sin(a) + v * Math.cos(a));
  }
  if (lane === 414) return court(225 + 58 * Math.cos(d / 58), 450 - 58 * Math.sin(d / 58));
  // The middle patrol winds in and out over three revolutions.
  const a = d / 45, r = 39 + 17 * Math.cos(a / 3);
  return court(180 + r * Math.cos(a), 274 + r * Math.sin(a));
}

function at(h, pos = h.pos) {
  if (!h.pattern) return court(pos, h.lane);
  const j = h.join;
  if (!j || pos >= 0) return loop(h.lane, h.phase + pos);
  const t = 1 + pos / j.length, f = t * t * (3 - 2 * t);
  const m = t * (1 - t) * j.length;
  return court(j.u + f * (j.x - j.u) + m * ((1 - t) * j.dir - t * j.vx),
    h.lane + f * (j.y - h.lane) - m * t * j.vy);
}

function patrol(lane, pos) {
  return { lane, pos, direction: pos >= 180 ? -1 : 1, from: 48, to: 312,
    speed: survival ? START_SPEED : PATROL, inside: false, ready: 0 };
}

// Ease from the real rail position and heading into the tangent of the nearest leg.
function bend(h) {
  const start = at(h);
  let phase, nearest = Infinity;
  const lap = h.lane === 138 ? 400 : tau * (h.lane === 414 ? 58 : 45);
  for (let i = 0; i < 24; i++) {
    const s = (i + .5) * lap / 24, d = gap(start, loop(h.lane, s));
    if (d < nearest) { nearest = d; phase = s; }
  }
  const a = loop(h.lane, phase), b = loop(h.lane, phase + .1);
  const length = Math.max(32, nearest * 1.45);
  const join = { u: h.pos, dir: h.direction, length,
    x: along(a), y: across(a), vx: (along(b) - along(a)) * 10, vy: (across(b) - across(a)) * 10 };
  return { ...h, pattern: true, phase, join, pos: -length, direction: 1 };
}

function changeTime(seconds, where) {
  const before = Math.ceil(remaining);
  remaining = seconds > 0 ? Math.min(CAP, remaining + seconds) : Math.max(0, remaining + seconds);
  // Show the full cost even if the hit uses the last fraction of a second.
  const change = seconds < 0 ? seconds : Math.ceil(remaining) - before;
  if (!change) return;
  const color = change > 0 ? gold : '#ff98a3';
  const label = (change > 0 ? '+' : '−') + Math.abs(change) + 's';
  // Put the badge beside the incoming path and keep it inside the court.
  const side = Math.abs(ball.vy) > Math.abs(ball.vx);
  const vx = side ? Math.sign(width / 2 - where.x) || 1 : 0;
  const vy = side ? 0 : Math.sign(height / 2 - where.y) || -1;
  effects.push({ ...where, vx, vy, age: 0, color, label, life: .85 });
  const flash = { color: [color, color, '#f8f9ff'] };
  if (!quiet.matches && change > 0) {
    flash.transform = ['none', 'scale(1.13)', 'scale(.98)', 'none', 'none', 'none'];
  }
  time.animate(flash, 690);
}

// At 15 stars, patrols aim halfway between their entry speed and the limit.
// Integrate the same gradual acceleration for real movement and shot prediction.
function patrolDistance(h, seconds, advance = false) {
  if (!survival) return PATROL * seconds;
  const progress = (points - 3) ** 2;
  const pace = START_SPEED + (MAX_SPEED - START_SPEED) * progress / (progress + 12 ** 2);
  const gain = (pace - h.speed) * (1 - Math.exp(-seconds / EASE_SECONDS));
  if (advance) h.speed += gain;
  return pace * seconds - EASE_SECONDS * gain;
}

// Rails stop short of a star. Loops turn back at the same clearance.
function rail(h, goal) {
  const cut = Math.sqrt(Math.max(0, 65 ** 2 - (across(goal) - h.lane) ** 2));
  return {
    from: cut && along(goal) < h.pos ? Math.max(48, along(goal) + cut) : 48,
    to: cut && along(goal) > h.pos ? Math.min(312, along(goal) - cut) : 312
  };
}

function advance(h, distance, goal) {
  const pos = h.pos + h.direction * distance;
  if (!h.pattern) {
    h.pos = clamp(pos, h.from, h.to);
    if (h.pos !== pos) h.direction *= -1;
  } else if (gap(at(h, pos), goal) < 65) {
    if (!h.join) h.direction *= -1;
  } else {
    h.pos = pos;
    if (pos >= 0) h.join = null;
  }
}

function moveHazard(h, step) {
  // Slow with the ball during a drag, independently of the real-time countdown.
  advance(h, patrolDistance(h, step / SPEED, true), target);
  const contact = at(h);
  const touching = gap(contact, ball) <= R + DANGER;
  if (touching && !h.inside && clock >= h.ready) {
    hazardHits++;
    changeTime(-COST, contact);
    play('hazard', contact.x / width);
    effects.push({ ...contact, color: '#ff8495', age: 0, size: 42, kind: 'hazard' });
    h.ready = clock + .85;
  }
  h.inside = touching;
}

function clearJoin(h, goal) {
  if (!h.join) return true;
  for (let s = h.pos; s <= 0; s += 5) if (gap(at(h, s), goal) < 71) return false;
  return gap(at(h, 0), goal) >= 71;
}

// Reserve the next .8 seconds of the current shot, including boosts, banks and
// a live reflector. Use the same small collision steps as the real ball.
function safeEntry(candidate) {
  const start = at(candidate);
  if (gap(start, ball) < 70 || gap(start, target) < 75 || !clearJoin(candidate, target)) return false;
  const p = { ...ball }, h = { ...candidate };
  let line = bar, clear = true;
  for (let i = 0; i < 48 && clear; i++) {
    const boost = 1.25 * clamp((boostUntil - clock - i / 60) / .26, 0, 1);
    travel(p, SPEED * (1 + boost) / 60, line, (q, hit, moved, step) => {
      if (hit === 'line') line = null;
      advance(h, patrolDistance(h, step / SPEED / (1 + boost), true), target);
      clear = gap(q, at(h)) > R + DANGER + 17;
      return clear;
    });
  }
  return clear;
}

const routes = [
  { lane: 138, enter: 3, turn: 12 },  // rocking diamond
  { lane: 414, enter: 8, turn: 20 },  // circle
  { lane: 276, enter: 15, turn: 28 }  // spiral
];

function stagePatrols() {
  nextEntry = clock + .25;
  const next = routes[hazards.length];
  if (next && points >= next.enter) {
    const lane = next.lane;
    const far = along(ball) < 180 ? 312 : 48;
    for (const pos of [far, 360 - far]) {
      const h = patrol(lane, pos);
      Object.assign(h, rail(h, target));
      if (safeEntry(h)) { hazards.push(h); break; }
    }
  }
  // Separate bands, including the curved entries, keep centers 64+ units apart.
  for (let j = 0; j < hazards.length; j++) {
    if (hazards[j].pattern || points < routes[j].turn) continue;
    const candidate = bend(hazards[j]);
    if (safeEntry(candidate)) hazards[j] = candidate;
  }
}

// Predict the return shot on a copy, including turns at a star or rail end.
function riskyShot(turn, goal, leg) {
  return hazards.some(source => {
    const h = { ...source };
    const { from, to } = h.pattern ? h : rail(h, goal);
    const span = to - from;
    let moved = 0;
    for (let i = 0; i <= 12; i++) {
      const f = i / 12, seconds = (turn.moved + leg * f) / SPEED;
      const distance = patrolDistance(h, seconds);
      let p;
      if (h.pattern) {
        while (moved < distance) {
          const step = Math.min(1, distance - moved);
          advance(h, step, goal);
          moved += step;
        }
        p = at(h);
      } else {
        const phase = (h.pos - from + h.direction * distance) % (2 * span);
        p = at(h, to - Math.abs(Math.abs(phase) - span));
      }
      const x = turn.x + f * (goal.x - turn.x), y = turn.y + f * (goal.y - turn.y);
      if (Math.hypot(x - p.x, y - p.y) < R + DANGER + 9) return true;
    }
    return false;
  });
}

function nextGoal() {
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Allow time for a stroke. The approach can bank off a wall before the turn.
  const budget = SPEED * clamp(remaining - .2, .8, 2.05);
  const coast = [], turns = [];
  travel({ ...ball }, 240, bar, (p, contact, moved) => {
    if (moved % 12 === 0) coast.push({ x: p.x, y: p.y });
    const extra = survival && points >= 12 && (moved === 56 || moved === 196);
    if (moved === 92 || moved === 150 || extra) turns.push({ x: p.x, y: p.y, moved });
  });
  let best, cost = Infinity;
  // A finite grid, including safe corners, backs up random samples on a crowded court.
  for (let i = -24; i < 35; i++) {
    const goal = {
      x: 44 + (width - 88) * (i < 0 ? Math.random() : i % 5 / 4),
      y: 44 + (height - 88) * (i < 0 ? Math.random() : Math.floor(i / 5) / 6)
    };
    const d = distance(ball, goal);
    if (d < 100 || hazards.some(h => gap(at(h), goal) < 90 || !clearJoin(h, goal)) ||
        coast.some(p => distance(p, goal) < STAR + R + 5)) continue;
    for (const turn of turns) {
      const leg = distance(turn, goal);
      const needed = turn.moved + leg - STAR - R;
      const miss = Math.max(0, needed - budget, d - 310, Math.min(160, budget * .58) - d);
      if (miss >= cost) continue;
      const penalty = miss + (riskyShot(turn, goal, leg) ? 150 : 0);
      if (!penalty) return goal;
      if (penalty < cost) { cost = penalty; best = goal; }
    }
  }
  return best;
}

function hitStar() {
  effects.push({ ...target, color: gold, age: 0, size: 51, kind: 'star', life: variant ? PICKUP_TIME : .4 });
  if (variant) play('star', target.x / width);
  score.textContent = digits(++points);
  score.parentElement.classList.add('pop');
  if (single && points === 1) hazards.push(patrol(138, 180));
  if (survival && points > 1) {
    changeTime(BONUS, target);
    nextEntry = 0;
  }

  if (variant) {
    target = nextGoal();
    for (const h of hazards) if (!h.pattern) Object.assign(h, rail(h, target));
  } else {
    // Preserve the original 45-second game's placement rule.
    do {
      target.x = 44 + Math.random() * (width - 88);
      target.y = 44 + Math.random() * (height - 88);
    } while (Math.hypot(target.x - ball.x, target.y - ball.y) < 190);
  }
}
score.parentElement.onanimationend = () => score.parentElement.classList.remove('pop');

// The preview, keyboard and real ball all take the same small steps. Even on a
// long frame the ball can't tunnel through a reflector, a wall or the star.
function travel(p, distance, line, visit) {
  for (let moved = 0; moved < distance;) {
    const step = Math.min(2, distance - moved);
    moved += step;
    p.x += p.vx * step;
    p.y += p.vy * step;
    let contact = '';
    if (p.x < R || p.x > width - R) {
      p.x = 2 * clamp(p.x, R, width - R) - p.x;
      p.vx *= -1;
      contact = 'wall';
    }
    if (p.y < R || p.y > height - R) {
      p.y = 2 * clamp(p.y, R, height - R) - p.y;
      p.vy *= -1;
      contact = 'wall';
    }
    if (line) {
      const { x, y, vx, vy, half } = line;
      const along = clamp((p.x - x) * vx + (p.y - y) * vy, -half, half);
      if (Math.hypot(p.x - x - along * vx, p.y - y - along * vy) <= R + 4) {
        const dot = p.vx * vx + p.vy * vy;
        p.vx = 2 * dot * vx - p.vx;
        p.vy = 2 * dot * vy - p.vy;
        contact = 'line';
        line = null;
      }
    }
    if (visit?.(p, contact, moved, step) === false) break;
  }
  return p;
}

function onStep(p, contact, moved, step) {
  for (const h of hazards) {
    moveHazard(h, step / (1 + power));
    if (remaining === 0) return false;
  }
  if (contact === 'line') {
    effects.push({ ...p, color: mint, age: 0, size: 32, kind: 'line', line: bar });
    if (variant) play('line', p.x / width, Math.abs(p.vx * bar.vy - p.vy * bar.vx));
    bar = null;
    if (drag) drag.used = true;
  } else if (contact) {
    if (variant && running) play('wall', p.x / width,
      Math.min(p.x, width - p.x) < R + 2 ? Math.abs(p.vx) : Math.abs(p.vy));
    effects.push({ x: p.x, y: p.y, color: '#bdbaff', age: 0, size: 18 });
  }
  if (running && Math.hypot(target.x - p.x, target.y - p.y) <= STAR + R) hitStar();
  const tip = trail.at(-1);
  if (!tip || Math.hypot(tip.x - p.x, tip.y - p.y) >= 2) {
    trail.push({ x: p.x, y: p.y });
    while (trail.length > (power ? 52 : 30)) trail.shift();
  }
}

// Keep distinct scores only. Blocked storage still allows a best for this page.
function showResults() {
  if (!finish.hidden) return;
  const key = 'ricochet-relay.scores.' + mode;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) bestScores.push(...saved.slice(0, 5));
  } catch {}
  bestScores = [...new Set([...bestScores, points])]
    .filter(n => Number.isSafeInteger(n) && n >= 0).sort((a, b) => b - a).slice(0, 5);
  let bestLabel = 'Personal best';
  try {
    localStorage.setItem(key, JSON.stringify(bestScores));
  } catch {
    bestLabel = 'Session best';
  }

  const result = points + (points === 1 ? ' star' : ' stars');
  document.querySelector('#result').textContent = result;
  document.querySelector('#best').textContent = bestLabel + ' ' + bestScores[0];
  document.querySelector('#scores').textContent = bestScores.length > 1 ?
    'Top scores   ' + bestScores.join(' · ') : '';

  // The rest of the run stays in memory. Only a deliberate click copies it.
  const duration = points ? activeSeconds.toFixed(1) + 's from first star' : 'No star collected';
  summary.value = ['Ricochet Relay v0.2', mode, result, duration,
    hazardHits + (hazardHits === 1 ? ' hazard hit' : ' hazard hits'),
    'Run ' + (++runs) + ' this session', input, width < height ? 'portrait' : 'landscape'].join(' · ');
  summary.hidden = true;
  copy.hidden = false;
  copy.textContent = 'Copy run summary';
  finish.hidden = false;
  retry.focus({ preventScroll: true });
}

copy.onclick = async () => {
  const run = runs;
  try {
    await navigator.clipboard.writeText(summary.value);
    if (runs === run) copy.textContent = 'Copied';
  } catch {
    if (finish.hidden || runs !== run) return;
    copy.hidden = true;
    summary.hidden = false;
    summary.focus({ preventScroll: true });
    summary.select();
  }
};

function frame(now) {
  const dt = Math.max(0, (now - (lastFrame ?? now)) / 1000);
  lastFrame = now;
  clock += dt;
  if (remaining > 0) {
    // Count only frames after star one. Classic still starts on the first stroke.
    const counting = variant ? points > 0 : running;
    const elapsed = Math.min(dt, remaining);
    if (points > 0) activeSeconds += elapsed;
    // Give a moving hand a brief aiming window. The round clock stays in real time.
    const slow = drag && !drag.used && (!variant || drag.drawn) ? clamp((drag.until - now) / 240, 0, 1) : 0;
    power = 1.25 * clamp((boostUntil - clock) / .26, 0, 1);
    const speed = (running ? SPEED : 155) * (1 - .7 * slow) * (1 + power);
    if (survival && points >= 3 && clock >= nextEntry && !slow) stagePatrols();
    travel(ball, speed * elapsed, bar, onStep);
    effects = effects.filter(e => (e.age += dt) < (e.life ?? .4));
    if (counting) {
      remaining = Math.max(0, remaining - elapsed);
      const display = '0:' + digits(Math.ceil(remaining));
      if (time.textContent !== display) {
        time.textContent = display;
        if (variant) {
          document.body.dataset.clock = remaining <= 0 ? 'over' : remaining <= 5 ? 'crimson' :
            remaining <= 10 ? 'magenta' : remaining <= 15 ? 'purple' : 'cool';
        }
      }
      if (remaining <= 0) {
        drag = bar = aim = null;
        if (variant) play('finish');
        showResults();
      }
    }
  }
  if (variant) {
    // Match the adaptive mix's range and ease out on a time bonus, even when muted.
    const level = clamp((12 - remaining) / 7.5, 0, 1);
    pressure += (level - pressure) * (1 - Math.exp(-dt / (level > pressure ? .14 : .32)));
    setMusicTension(remaining);
  }
  draw();
  if (remaining > 0) requestAnimationFrame(frame);
}

function position(e) {
  const box = canvas.getBoundingClientRect();
  return { x: (e.clientX - box.left) * width / box.width,
    y: (e.clientY - box.top) * height / box.height };
}

function stroke(e) {
  if (!drag || e.pointerId !== drag.id || drag.used) return;
  const p = position(e), dx = p.x - drag.x, dy = p.y - drag.y;
  const length = Math.hypot(dx, dy);
  if (variant ? Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < drag.threshold : length < 7) return;
  if (variant && !drag.drawn) play('draw', drag.x / width);
  drag.drawn = true;
  const vx = dx / length, vy = dy / length;
  const half = clamp(length, 50, 148) / 2;
  let middle = Math.max(25, length / 2);
  // Trim long swipes around the part crossing the guide. Never change the angle.
  if (middle > half) {
    const full = { x: (drag.x + p.x) / 2, y: (drag.y + p.y) / 2, vx, vy, half: middle };
    travel({ ...ball }, 190, full, (q, contact) => {
      if (contact !== 'line') return;
      middle = clamp((q.x - drag.x) * vx + (q.y - drag.y) * vy, half, length - half);
      return false;
    });
  }
  bar = { x: drag.x + vx * middle, y: drag.y + vy * middle, vx, vy, half };
  running = true;
}

canvas.onpointerdown = e => {
  if (e.button !== 0 || drag || remaining <= 0) return;
  e.preventDefault();
  if (variant) unlock();
  input = e.pointerType || 'pointer';
  canvas.blur();
  canvas.setPointerCapture(e.pointerId);
  aim = null;
  cue.textContent = touchCue;
  drag = { ...position(e), id: e.pointerId, until: performance.now() + 880,
    sx: e.clientX, sy: e.clientY, start: e.timeStamp, threshold: e.pointerType === 'touch' ? 18 : 8 };
};
canvas.onpointermove = stroke;
canvas.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  stroke(e);
  if (variant) {
    unlock();
    // Finger drift leaves the live reflector alone. Once drawn, a swipe can't boost.
    if (!drag.drawn && e.timeStamp - drag.start <= 300 && clock >= boostUntil + .32) {
      running = true;
      boostUntil = clock + .54;
      play('boost', ball.x / width);
      effects.push({ x: ball.x, y: ball.y, color: '#80ebff', age: 0, size: 36, kind: 'boost' });
    }
  }
  drag = null;
};
canvas.onpointercancel = e => {
  if (drag?.id !== e.pointerId) return;
  if (variant && drag.drawn) bar = null;
  drag = null;
};
canvas.onlostpointercapture = e => {
  if (drag?.id === e.pointerId) drag = null;
};
canvas.oncontextmenu = e => e.preventDefault();

function keyboardLine() {
  const { x, y } = travel({ ...ball }, aim.distance);
  return { x, y, vx: Math.cos(aim.angle), vy: Math.sin(aim.angle), half: 57 };
}
function keyboardAim() {
  aim ??= { angle: 0, distance: 94 };
  cue.textContent = '←→ Angle · ↑↓ Distance · Space Place';
}
canvas.onfocus = () => { if (!bar && remaining > 0 && canvas.matches(':focus-visible')) keyboardAim(); };
window.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || drag || remaining <= 0) return;
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) return;
  e.preventDefault();
  if (e.key === ' ' && e.repeat) return;
  if (variant) unlock();
  bar = null;
  keyboardAim();
  if (e.key === 'ArrowLeft') aim.angle -= Math.PI / 36;
  if (e.key === 'ArrowRight') aim.angle += Math.PI / 36;
  if (e.key === 'ArrowUp') aim.distance = Math.min(170, aim.distance + 8);
  if (e.key === 'ArrowDown') aim.distance = Math.max(38, aim.distance - 8);
  if (e.key === ' ') {
    if (variant) play('draw');
    input = 'keyboard';
    bar = keyboardLine();
    aim = null;
    running = true;
  }
});
retry.onclick = e => {
  reset();
  if (e.detail === 0) canvas.focus({ preventScroll: true });
};
document.addEventListener('visibilitychange', () => { lastFrame = drag = null; });

function disk(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ring(x, y, r, color, weight, start = 0, end = Math.PI * 2) {
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, start, end);
  ctx.stroke();
}

function segment(x, y, x2, y2, color, weight) {
  ctx.lineWidth = weight;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + 'ac');
  g.addColorStop(1, color + '00');
  disk(x, y, r, g);
}

// Trace a traveling wave inside the rim. Neither the playfield nor the HUD moves.
function paintPressure() {
  if (pressure < .015 || quiet.matches || remaining <= 0) return;
  const beat = clock * tau * 1.2; // Half-time pulse under the 144 BPM score.
  const amplitude = pressure * (9 + 2 * Math.sin(beat));
  ctx.save();
  ctx.lineJoin = 'miter';
  for (let side = 0; side < 4; side++) {
    const length = side % 2 ? height : width;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    for (let x = 0; x <= length; x += 12) {
      const a = x / length * tau + side * 1.7;
      const wave = .53 + .32 * Math.sin(3 * a - beat) + .15 * Math.sin(5 * a + beat * .6);
      const taper = clamp(Math.min(x, length - x) / 60, 0, 1);
      ctx.lineTo(x, 1 + amplitude * wave * taper);
    }
    ctx.lineTo(length, -4);
    ctx.globalAlpha = pressure;
    ctx.fillStyle = '#ff296e93';
    ctx.fill();
    ctx.strokeStyle = '#ff4c9255';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = '#ffbfdc';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.translate(0, 3 * pressure);
    ctx.strokeStyle = '#83faff99';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.translate(length, -3 * pressure);
    ctx.rotate(Math.PI / 2);
  }
  ctx.restore();
}

function paintCourt() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  paintPressure();
  // Move the court markings for a fraction of each tick. Keep all play coordinates fixed.
  const tense = variant && !quiet.matches && remaining > 0 && remaining <= 5;
  if (tense) {
    ctx.save();
    const phase = Math.ceil(remaining) - remaining;
    const kick = Math.max(0, 1 - phase * 4);
    ctx.translate(.7 * kick * Math.sin(phase * 56), .5 * kick * Math.sin(phase * 78));
  }
  const cx = width / 2, cy = height / 2;
  const ink = '#b1b6ff32';
  ring(cx, cy, 69, ink, 1.2);
  ring(cx, cy, 75, ink, .8);
  ctx.setLineDash([5, 8]);
  if (width > height) segment(cx, 0, cx, height, ink, 1.3);
  else segment(0, cy, width, cy, ink, 1.3);
  ctx.setLineDash([]);
  for (const cornerX of [0, width]) for (const cornerY of [0, height]) {
    ctx.save();
    ctx.translate(cornerX, cornerY);
    ctx.scale(cornerX ? -1 : 1, cornerY ? -1 : 1);
    ctx.strokeStyle = '#aba4ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, 40);
    ctx.arcTo(5, 5, 40, 5, 14);
    ctx.lineTo(40, 5);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const n = 52 + i * 7;
      segment(n, 4, n - 3, 9, '#9d99f9', 2.5);
      segment(4, n, 9, n - 3, '#9d99f9', 2.5);
    }
    ctx.restore();
  }
  if (tense) ctx.restore();
}

function starPath(x, y, radius, angle = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = angle + i * Math.PI / 5 - Math.PI / 2;
    const r = i % 2 ? radius * .49 : radius;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

function paintTarget(pickup) {
  const { x, y } = target;
  const t = quiet.matches ? 0 : clock;
  const pulse = Math.sin(t * 4.5);
  glow(x, y, 60 + 5 * pulse, '#ffc840');
  ring(x, y, STAR + pulse, gold, 2.5);
  for (let i = 0; i < 4; i++) {
    const a = t * .85 + i * Math.PI / 2;
    ring(x, y, 31 + 2 * pulse, gold, 2.6, a, a + .32);
  }
  const pop = pickup ? Math.sin(26 * pickup.age) * Math.exp(-8 * pickup.age) : 0;
  starPath(x, y, 17.5 + pulse * .6 + 6 * pop, -.3 * pop);
  ctx.strokeStyle = '#ff9f3a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.fill();
}

function paintBar(line) {
  const { x, y, vx, vy, half } = line;
  const dx = vx * half, dy = vy * half;
  ctx.save();
  if (aim) ctx.globalAlpha = .72;
  segment(x - dx, y - dy, x + dx, y + dy, '#25fad932', 16);
  segment(x - dx, y - dy, x + dx, y + dy, mint, 6);
  segment(x - dx, y - dy, x + dx, y + dy, '#d1fff5', 2);
  for (const s of [-1, 1]) {
    disk(x + dx * s, y + dy * s, 5, mint);
    disk(x + dx * s, y + dy * s, 2.5, '#243065');
  }
  ctx.restore();
}

function paintGuide(line) {
  let bounce = 0;
  travel({ ...ball }, line ? 420 : 164, line, (p, contact, moved) => {
    if (!bounce && moved > 190) return false;
    if (Math.hypot(target.x - p.x, target.y - p.y) <= STAR + R) return false;
    if (contact === 'line') {
      bounce = moved;
      ring(p.x, p.y, R, '#bafff4aa', 1.3);
    }
    if (moved % 12 || moved < 20) return;
    const distance = moved - bounce;
    const fade = 1 - distance / (bounce ? 245 : line ? 195 : 170);
    if (fade <= 0) return false;
    ctx.globalAlpha = fade;
    disk(p.x, p.y, bounce ? 2.6 : 2.1, bounce ? mint : '#ffffff');
    ctx.globalAlpha = 1;
  });
}

// A hollow echo distinguishes the collected star from the next solid target.
// Each burst is drawn from its age, with a fixed count and no game RNG calls.
function paintPickup({ x, y, age }) {
  const t = age / PICKUP_TIME, fade = 1 - t, spread = 1 - fade ** 3;
  ctx.save();
  ctx.globalAlpha = fade ** 2;
  glow(x, y, 65 + 50 * spread, '#ff9d21');
  const radius = 23 + 64 * spread;
  ring(x, y, radius, '#ff9c3e88', 13 * fade);
  ring(x, y, radius, '#fffeb5', 4 * fade);
  if (t > .14) ring(x, y, 14 + 55 * (1 - (fade / .86) ** 3), gold, 3 * fade);
  ctx.globalAlpha = Math.max(0, 1 - age / .31);
  starPath(x, y, 17 + 36 * Math.sin(Math.min(1, age / .23) * Math.PI / 2), .5 * spread);
  ctx.fillStyle = '#ffd83d72';
  ctx.fill();
  ctx.strokeStyle = '#fffbd6';
  ctx.lineWidth = 5 * fade;
  ctx.stroke();
  ctx.globalAlpha = Math.min(1, 2 * fade);
  for (let i = 0; i < 15; i++) {
    const a = i * tau / 15 + .22 * spread - Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    const r = 17 + (52 + i * 31 % 48) * spread;
    const px = x + dx * r, py = y + dy * r + 23 * t * t;
    if (i % 3 === 0) {
      starPath(px, py, 9 * fade, 4 * t + i);
      ctx.fillStyle = gold;
      ctx.fill();
    } else {
      const size = (i % 3 === 1 ? 23 : 11) * fade ** 2;
      segment(px, py, px + dx * size, py + dy * size, i % 3 === 1 ? '#fffdd0' : '#ffb342', 4 * fade);
      disk(px + dx * 18 * fade, py + dy * 18 * fade, 2.3 * fade, gold);
    }
  }
  ctx.restore();
}

// Bend the spent reflector away from the outgoing shot, then snap it back.
// All coordinates are local to the point of contact on the original segment.
function paintImpact(e) {
  const { x, y, vx, vy, half } = e.line;
  const offset = clamp((e.x - x) * vx + (e.y - y) * vy, -half, half);
  const normal = e.vy * vx - e.vx * vy;
  const sign = Math.sign(normal) || 1;
  const force = .72 + .28 * Math.abs(normal);
  const t = e.age / .4, fade = 1 - t;
  const bend = -19 * force * Math.sin(39 * e.age) * fade ** 3;
  ctx.save();
  ctx.transform(vx, vy, -vy * sign, vx * sign, x + vx * offset, y + vy * offset);
  ctx.globalAlpha = fade ** 3;
  glow(0, 0, 76 * force, '#17ffec');
  for (const side of [-1, 1]) {
    const end = side * half - offset;
    ctx.beginPath();
    ctx.moveTo(0, bend);
    ctx.quadraticCurveTo(end * .45, bend, end, 0);
    ctx.strokeStyle = '#46ffe66e';
    ctx.lineWidth = 18 * fade;
    ctx.stroke();
    ctx.strokeStyle = '#e5fffd';
    ctx.lineWidth = 6 * fade;
    ctx.stroke();
    ring(end, 0, 5 + 20 * t, mint, 3 * fade);
    disk(end, 0, 5 * fade, '#fff');
  }
  const flare = Math.max(0, 1 - e.age / .18);
  ctx.globalAlpha = flare;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    const r = i % 2 ? 7 : i % 4 ? 25 : 49;
    ctx.lineTo(Math.cos(a) * r * force, bend + Math.sin(a) * r * .72);
  }
  ctx.closePath();
  ctx.fillStyle = '#eefffd';
  ctx.fill();
  ctx.globalAlpha = Math.min(1, 1.6 * fade);
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12 + .24;
    const dx = Math.cos(a), dy = Math.sin(a) * .84 + .22;
    const r = (38 + i * 23 % 42) * (1 - fade ** 3) * force;
    const tip = r + (i % 2 ? 29 : 15) * fade ** 2;
    segment(dx * r, dy * r, dx * tip, dy * tip, i % 3 ? mint : '#fff', 3.6 * fade);
  }
  ctx.restore();
}

// Smaller facets for boost and hazard feedback.
function paintBurst({ x, y, age, color, size, kind }) {
  if (!variant || quiet.matches || !kind) return;
  const f = age / .4;
  ctx.save();
  ctx.globalAlpha = (1 - f) ** 2;
  glow(x, y, size * (1 + f), color);
  ctx.globalAlpha = Math.min(1, 1.6 * (1 - f));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + .4 + .3 * f;
    const r = size * (.4 + Math.sqrt(f) * (i % 2 ? 1.15 : .68));
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    const s = (1 - f) * (i % 3 ? 3.7 : 6.5);
    segment(px - s * .68, py, px + s * .68, py, color, 1.6);
    segment(px, py - s, px, py + s, color, 1.9);
  }
  ctx.restore();
}

function paintBall(impact) {
  const boost = power && !quiet.matches;
  const kick = impact && impact.age < .23;
  const accent = boost ? '#59e6ff' : '#fa5bb0';
  const core = boost || kick ? '#d8fffa' : '#ffbdcb';
  for (let i = 0; i < trail.length; i++) {
    const a = trail[i], b = trail[i + 1] ?? ball;
    const f = (i + 1) / trail.length;
    ctx.globalAlpha = f;
    segment(a.x, a.y, b.x, b.y, accent, (boost ? 19 : 15) * f);
    if (f > .42) segment(a.x, a.y, b.x, b.y, core, (kick ? 14 : 9) * (f - .42));
  }
  ctx.globalAlpha = 1;
  const { x, y } = ball;
  if (boost) {
    for (const side of [-1, 1]) {
      const dx = x - ball.vy * 14 * side, dy = y + ball.vx * 14 * side;
      const length = Math.min(42 * power, 40);
      segment(dx - ball.vx * 7, dy - ball.vy * 7, dx - ball.vx * length, dy - ball.vy * length, '#a6faff', 1.7);
    }
  }
  if (kick) {
    // Squeeze on contact, stretch along the exit, settle at the true ball center.
    const t = impact.age;
    const stretch = 1 - .34 * Math.cos(37 * t) * (1 - t / .23) ** 1.5;
    const heading = Math.atan2(ball.vy, ball.vx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(stretch, 1 / stretch);
    ctx.rotate(-heading);
    ctx.translate(-x, -y);
  }
  glow(x, y, boost || kick ? 36 : 27, kick ? mint : boost ? accent : '#ffa8ef');
  disk(x, y, R + 1.6, boost || kick ? '#b6fff5' : '#ffc9f1');
  disk(x, y, R, '#fff');
  if (kick) ctx.restore();
}

function paintHazard(h) {
  const { x, y } = at(h);
  if (!h.pattern) {
    const a = at(h, h.from), b = at(h, h.to);
    segment(a.x, a.y, b.x, b.y, '#ff869d55', 1.4);
    for (const end of [a, b]) disk(end.x, end.y, 2.6, '#ff879c');
  } else {
    // A faint trace of the route ahead and a single brighter direction marker.
    const lap = h.lane === 138 ? 400 : h.lane === 414 ? tau * 58 : tau * 60;
    const preview = { ...h };
    ctx.beginPath();
    ctx.moveTo(x, y);
    let marker;
    for (let s = 0; s < lap - (h.join ? h.pos : 0); s += 4) {
      advance(preview, 4, target);
      // Freeze the diamond’s angle for this frame so all four sides stay straight.
      const p = h.lane === 138 && !preview.join ?
        loop(h.lane, h.phase + preview.pos, h.phase + Math.max(h.pos, 0)) : at(preview);
      if (s === 36) marker = p;
      ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = '#ff92a966';
    ctx.lineWidth = 1.45;
    ctx.stroke();
    disk(marker.x, marker.y, 2.6, '#ffadb9');
  }

  const flash = clamp((h.ready - clock) / .85, 0, 1);
  glow(x, y, 42, '#ff2648');
  disk(x, y, DANGER, flash > .75 ? '#ff6276' : '#d91240');
  ring(x, y, DANGER - 1.5, '#ff8796', 3);
  segment(x - 7, y - 7, x + 7, y + 7, '#fff2ea', 4.5);
  segment(x + 7, y - 7, x - 7, y + 7, '#fff2ea', 4.5);
}

function paintTime({ x, y, vx, vy, age, label, color, life }) {
  const offset = 44 + (quiet.matches ? 0 : 16 * age);
  x += vx * offset;
  y += vy * offset;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (life - age) * 4);
  ctx.font = '900 19px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#361538';
  ctx.fillStyle = color;
  ctx.strokeText(label, x, y);
  ctx.fillText(label, x, y);
  ctx.restore();
}

function draw() {
  paintCourt();
  let impact, pickup;
  // Limit overlapping bursts, and keep the active objects and aim on top.
  for (let i = Math.max(0, effects.length - BURST_LIMIT); i < effects.length; i++) {
    const effect = effects[i];
    if (effect.label) continue;
    if (variant && !quiet.matches) {
      if (effect.kind === 'star') {
        pickup = effect;
        paintPickup(effect);
        continue;
      }
      if (effect.line) {
        impact = effect;
        paintImpact(effect);
        continue;
      }
    }
    if (effect.age >= .4) continue;
    paintBurst(effect);
    const { x, y, color, size, age } = effect;
    const f = quiet.matches ? .42 : Math.sqrt(age / .4);
    ctx.globalAlpha = 1 - age / .4;
    ring(x, y, 5 + size * f, color, 3 * (1 - f) + 1);
    if (!quiet.matches && size > 18) for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + .19;
      const dx = Math.cos(a), dy = Math.sin(a);
      const r = size * (.5 + f) * (i % 2 ? 1 : .8);
      const end = r + 13 * (1 - f);
      segment(x + r * dx, y + r * dy, x + end * dx, y + end * dy, color, 3);
    }
    ctx.globalAlpha = 1;
  }
  for (const h of hazards) paintHazard(h);
  paintTarget(pickup);
  const line = aim ? keyboardLine() : bar;
  paintGuide(line);
  if (line) paintBar(line);
  if (drag && !drag.used && !bar) ring(drag.x, drag.y, 6, mint, 2);
  for (const effect of effects) if (effect.label) paintTime(effect);
  paintBall(impact);
}

fit();
reset();
new ResizeObserver(fit).observe(main);

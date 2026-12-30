import { enableSounds, unlock, play, setMusicTension, pauseAudio } from './sound.js';
import { installMenu, quiet } from './menu.js';
import { makeCourt, clearance, trim, rebound, paintRails } from './arena.js';

const main = document.querySelector('main');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const score = document.querySelector('#score');
const time = document.querySelector('#time');
const finish = document.querySelector('#finish');
const retry = document.querySelector('#retry');
const copy = document.querySelector('#copy');
const summary = document.querySelector('#summary');
const header = document.querySelector('header');
const spill = document.querySelector('#spill');
const params = new URLSearchParams(location.search);
const alternate = document.querySelector('#alternate');
const dayLabel = document.querySelector('#day');
const pageTitle = document.title;
const instructions = document.querySelector('#instructions');
const initialMode = ['daily', 'survival', 'hazards', 'classic'].find(mode => params.get(mode) === '1');
const classicRules = instructions.textContent;
let daily, survival, single, variant, rules, duration, paused = true;
const R = 10, STAR = 25, SPEED = 222;
const DANGER = 20, PATROL = 40, BONUS = 3, COST = 2, CAP = 40;
const START_SPEED = 12, MAX_SPEED = 60, EASE_SECONDS = 3;
const GLIDE_TIME = 2, GLIDE_LENGTH = 64;
const hazards = [];
const PICKUP_TIME = .56, BURST_LIMIT = 8;
const mint = '#56ffdb', gold = '#fff364';
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const digits = n => String(n).padStart(2, '0');
let width = 360, height = 552;
let ball, target, points, remaining, running, bar, drag, aim;
const BOOST = .54, REBOUND = .18, SURGE = .30;
const lime = '#96ff42';
let boostUntil, boostLimit, surgeUntil, power, nextEntry;
let arena, incoming, warningAt, changedAt, nextGlideScore, strip;
const sessionBests = new Map();
let frameId, runs = 0;
let activeSeconds, hazardHits, input, day, bankUntil, banked;
let trail = [], effects = [], lastFrame, clock = 0, pressure = 0;

// Rotate the same court for wide screens. Resizing never starts a fresh round.
function fit() {
  const side = main.clientWidth >= main.clientHeight * 1.55;
  main.classList.toggle('side', side);
  const gap = parseFloat(getComputedStyle(main).gap);
  const freeWidth = main.clientWidth - (side ? header.offsetWidth + gap : 0);
  const freeHeight = main.clientHeight - (side ? 0 : header.offsetHeight + gap);
  if ((freeWidth > freeHeight) !== (width > height)) {
    [width, height] = [height, width];
    if (arena) arena = makeCourt(arena.level, width, height);
    if (incoming) incoming = makeCourt(incoming.level, width, height);
    for (const p of [ball, target, bar, ...trail, ...effects]) {
      if (!p) continue;
      [p.x, p.y] = [p.y, p.x];
      if ('vx' in p) [p.vx, p.vy] = [p.vy, p.vx];
    }
    for (const e of effects) if (e.line) e.line = null;
    drag = aim = null;
  }
  const scale = Math.max(.1, Math.min(freeWidth / width, freeHeight / height, 2.25));
  main.style.setProperty('--width', scale * width + 'px');
  main.style.setProperty('--space', Math.max(0, freeHeight - scale * height) + 'px');
  main.style.setProperty('--height', scale * height + 'px');
  main.style.setProperty('--dot', scale * 18 + 'px');
  const pixels = scale * Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width * pixels);
  canvas.height = Math.round(height * pixels);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  if (remaining === 0 || (paused && ball)) draw();
}

// Use a separate stream for each pickup. Skipping a crowded candidate never
// consumes the next star's sequence. All samples use the upright court.
function dailyStream(index) {
  let state = Math.imul(Number(day.replaceAll('-', '')) ^ Math.imul(index + 1, 0x9e3779b9), 0x85ebca6b);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function startDaily() {
  day = new Date().toISOString().slice(0, 10);
  const stamp = new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  dayLabel.textContent = 'Daily · ' + stamp;
  document.title = 'Ricochet Relay · Daily ' + day + ' UTC';

  const sample = dailyStream(0), start = .13 + .24 * sample();
  const left = sample() < .5, top = sample() < .5;
  const dx = 360 - 2 * R, dy = 552 - 2 * R, diagonal = Math.hypot(dx, dy);
  const v = court((left ? 1 : -1) * dx / diagonal, (top ? 1 : -1) * dy / diagonal);
  ball = { ...court(R + dx * (left ? start : 1 - start), R + dy * (top ? start + .5 : .5 - start)),
    vx: v.x, vy: v.y };
}

function reset() {
  // A mode switch can interrupt the opening orbit, unlike a retry after time expires.
  cancelAnimationFrame(frameId);
  const dx = width - 2 * R, dy = height - 2 * R;
  const diagonal = Math.hypot(dx, dy);
  // The opening orbit misses the center. A horizontal or vertical bank can break it.
  ball = { x: R + dx * .22, y: R + dy * .72, vx: dx / diagonal, vy: dy / diagonal };
  dayLabel.hidden = !daily;
  if (daily) {
    startDaily();
    alternate.textContent = '← Survival';
    instructions.textContent = rules + ' The daily challenge changes at midnight UTC.';
  } else if (survival) {
    document.title = pageTitle;
    alternate.textContent = 'Daily run';
    instructions.textContent = rules;
  }
  // Keep the opening mode switch in Pause, then offer it alongside results.
  alternate.className = 'app-quiet';
  document.querySelector('#app-paused .app-panel').append(alternate);
  alternate.hidden = !survival;
  bankUntil = -1;
  banked = false;
  target = { x: width / 2, y: height / 2 };
  hazards.length = 0;
  arena = incoming = strip = null;
  warningAt = changedAt = 0;
  nextEntry = 0;
  nextGlideScore = 22;
  boostUntil = boostLimit = surgeUntil = -1;
  power = pressure = 0;
  points = activeSeconds = hazardHits = 0;
  input = 'keyboard';
  remaining = duration;
  running = false;
  drag = bar = aim = null;
  effects = [];
  trail = [];
  score.textContent = '00';
  time.textContent = '0:' + duration;
  if (variant) {
    delete document.body.dataset.clock;
    for (const animation of time.getAnimations()) animation.cancel();
  }
  finish.hidden = true;
  lastFrame = null;
  frameId = requestAnimationFrame(frame);
}

// Patrols run along the short axis and rotate with the court.
const along = p => width < height ? p.x : p.y;
const across = p => width < height ? p.y : p.x;

const court = (u, v) => width < height ? { x: u, y: v } : { x: v, y: u };
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const tau = 2 * Math.PI;

// Shared progress (in court units) keeps the three patrols in phase. Each
// return trip flips the formation end for end. Even the pinwheel leaves both
// long banks open and a safe pocket around the centre.
const laps = [650, 680, 496];
const formation = round => (round - 1) % laps.length;
const triangle = n => Math.abs(((n % 4 + 4) % 4) - 2) - 1;

function dance(round, slot, d) {
  const kind = formation(round), phase = d / laps[kind];
  const a = phase * tau;
  let u, v;
  if (kind === 0) {
    // A pair of shutters pinches the central gap while a wide sweep cuts off the exit.
    const side = slot ? 1 : -1;
    u = 180 + (slot === 2 ? 122 * Math.sin(a) : side * (98 + 50 * Math.cos(a)));
    v = slot === 2 ? 385 - 32 * Math.sin(2 * a) : 186 + 58 * Math.sin(a);
  } else if (kind === 1) {
    // A breathing, rotating triangle. The three hazards share one scalloped orbit.
    const angle = a + slot * tau / 3, radius = 108 + 20 * Math.sin(3 * a);
    u = 180 + radius * Math.cos(angle);
    v = 276 + radius * Math.sin(angle);
  } else {
    // Three broad diamonds pass the opening down the court like a wave.
    const leg = phase * 4 + slot * 4 / 3;
    u = 180 + 124 * triangle(leg);
    v = 130 + 146 * slot + 40 * triangle(leg - 1);
  }
  return court(u, (round - 1) % 6 < 3 ? v : 552 - v);
}

// Work in court coordinates, so a resize rotates the entire route with the ball.
function loop(lane, d, orientation = d) {
  if (lane === 138) {
    // Four straight legs, with a slow rocking rotation independent of the corners.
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
  if (!j || pos >= 0) return h.round ? dance(h.round, h.slot, h.phase + pos) : loop(h.lane, h.phase + pos);
  const t = 1 + pos / j.length, f = t * t * (3 - 2 * t);
  const m = t * (1 - t) * j.length;
  return court(j.u + f * (j.x - j.u) + m * ((1 - t) * j.dx - t * j.vx),
    j.v + f * (j.y - j.v) + m * ((1 - t) * j.dy - t * j.vy));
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
  const join = { u: h.pos, v: h.lane, dx: h.direction, dy: 0, length,
    x: along(a), y: across(a), vx: (along(b) - along(a)) * 10, vy: (across(b) - across(a)) * 10 };
  return { ...h, pattern: true, phase, join, pos: -length, direction: 1 };
}

function changeTime(seconds, where, combo = false) {
  const before = Math.ceil(remaining);
  remaining = seconds > 0 ? Math.min(CAP, remaining + seconds) : Math.max(0, remaining + seconds);
  // Show the full cost even if the hit uses the last fraction of a second.
  const change = seconds < 0 ? seconds : Math.ceil(remaining) - before;
  if (!change) return;
  const color = change > 0 ? gold : '#ff997b';
  const extra = combo && change > BONUS;
  const label = (change > 0 ? '+' : '−') + (extra ? BONUS : Math.abs(change)) + 's';
  // Put the badge beside the incoming path and keep it inside the court.
  const side = Math.abs(ball.vy) > Math.abs(ball.vx);
  let vx = side ? Math.sign(width / 2 - where.x) || 1 : 0;
  let vy = side ? 0 : Math.sign(height / 2 - where.y) || -1;
  if (extra || change < 0) {
    // Keep large labels away from the ball's direction of travel.
    const sign = Math.sign((height / 2 - where.y) * ball.vx - (width / 2 - where.x) * ball.vy) || 1;
    vx = -ball.vy * sign;
    vy = ball.vx * sign;
  }
  if (change < 0) {
    // A hit can be right beside the star. Pick a clear side for the penalty
    // once, so the badge never chases the moving ball or covers the goal.
    let best = -Infinity;
    for (const [u, v] of [[vx, vy], [-vx, -vy], [-vy, vx], [vy, -vx]]) {
      const p = { x: clamp(where.x + u * 66, 35, width - 35),
        y: clamp(where.y + v * 66, 20, height - 20) };
      const room = Math.min(gap(p, starAt()) - 67, gap(p, ball) - 44,
        ...hazards.map(h => gap(p, at(h)) - 55));
      if (room > best) { best = room; vx = u; vy = v; }
      if (room >= 0) break;
    }
  }
  effects.push({ ...where, vx, vy, age: 0, color, label, extra, life: .85 });
  const flash = { color: [color, color, '#f8f9ff'] };
  if (!quiet.matches) {
    flash.transform = change > 0 ? ['none', 'scale(1.13)', 'scale(.98)', 'none', 'none', 'none'] :
      ['none', 'translateY(.08em) scale(1.06, 1.22)', 'translateY(-.04em) scale(.96)', 'none', 'none', 'none', 'none', 'none'];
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
  } else if (h.round) {
    // Reverse the whole formation together when one member would cover the star.
    // Everyone advances at the same pace, including copies used by shot prediction.
    if (!h.join) for (let i = 0; i < 3; i++) {
      if (trackGap(dance(h.round, i, h.phase + pos), goal) < 65) {
        h.direction *= -1;
        return;
      }
    }
    h.pos = pos;
    if (pos >= 0) h.join = null;
  } else if (trackGap(at(h, pos), goal) < 65) {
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
    bankUntil = -1;
    changeTime(-COST, contact);
    play('hazard', contact.x / width);
    h.hit = court(ball.vx, ball.vy);
    effects.push({ ...contact, vx: ball.vx, vy: ball.vy, color: '#ff8495', age: 0, size: 42, kind: 'hazard' });
    h.ready = clock + .85;
  }
  h.inside = touching;
}

function clearJoin(h, goal) {
  if (!h.join) return true;
  for (let s = h.pos; s <= 0; s += 5) if (trackGap(at(h, s), goal) < 71) return false;
  return trackGap(at(h, 0), goal) >= 71;
}

// Keep the two-extension budget. A reflector refreshes one short extra kick
// inside that window. It never multiplies speed or outlasts the tap's boost.
function reflectedBoost(until, now) {
  if (until <= now) return [until, -1];
  const end = Math.min(until + REBOUND, now + BOOST, boostLimit);
  return [end, Math.min(end, now + SURGE)];
}

// Shared by travel, hazard entry and the moving-star guide. Top speed is 2.9×.
function boostPower(now, until, surge) {
  return 1.25 * clamp((until - now) / .26, 0, 1) + .65 * clamp((surge - now) / .16, 0, 1);
}

// Reserve the next .8 seconds of the current shot, including boosts, banks and
// a live reflector. Use the same small collision steps as the real ball.
function safeEntry(candidate) {
  const start = at(candidate);
  if (gap(start, ball) < 70 || gap(start, target) < 75 || !clearJoin(candidate, target)) return false;
  const p = { ...ball }, h = { ...candidate };
  let line = bar, clear = true, until = boostUntil, surge = surgeUntil;
  for (let i = 0; i < 48 && clear; i++) {
    const now = clock + i / 60;
    const boost = boostPower(now, until, surge);
    travel(p, SPEED * (1 + boost) / 60, line, (q, hit, moved, step) => {
      if (hit === 'line') {
        [until, surge] = reflectedBoost(until, now);
        line = null;
      }
      advance(h, patrolDistance(h, step / SPEED / (1 + boost), true), target);
      clear = gap(q, at(h)) > R + DANGER + 17;
      return clear;
    });
  }
  return clear;
}

const routes = [
  { lane: 138, enter: 3, turn: 12 },  // rocking diamond
  { lane: 414, enter: 8, turn: 16 },  // circle
  { lane: 276, enter: 15, turn: 20 }  // spiral
];

// Assign each live hazard to a nearby point on the same beat. A short cubic
// lead-in keeps both headings and positions continuous. Try only a bounded
// set of low-travel arrangements, otherwise keep the existing patrols moving.
function arrange(round) {
  const starts = hazards.map(h => at(h));
  if (starts.some(p => gap(p, ball) < 70 || gap(p, target) < 75)) return;
  const plans = [];
  for (let i = 0; i < 12; i++) {
    const phase = laps[formation(round)] * i / 12;
    const ends = [0, 1, 2].map(slot => dance(round, slot, phase));
    for (const slots of [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]]) {
      const distances = starts.map((p, j) => gap(p, ends[slots[j]]));
      const longest = Math.max(...distances);
      plans.push({ phase, slots, longest, cost: longest + .25 * distances.reduce((a, b) => a + b) });
    }
  }
  const speed = hazards.reduce((sum, h) => sum + h.speed, 0) / 3;
  for (const { phase, slots, longest } of plans.sort((a, b) => a.cost - b.cost).slice(0, 12)) {
    const length = Math.max(48, longest * 1.45);
    const trio = hazards.map((h, i) => {
      const start = starts[i], next = at(h, h.pos + .1 * h.direction);
      const slot = slots[i], end = dance(round, slot, phase), after = dance(round, slot, phase + .1);
      const scale = 10 * Math.min(1, 60 / length);
      const join = { length, u: along(start), v: across(start),
        dx: (along(next) - along(start)) * scale, dy: (across(next) - across(start)) * scale,
        x: along(end), y: across(end),
        vx: (along(after) - along(end)) * scale, vy: (across(after) - across(end)) * scale };
      return { ...h, round, slot, phase, speed, pattern: true, join, pos: -length, direction: 1 };
    });
    if (!clearApproach(trio, length) || !trio.every(safeEntry)) continue;
    hazards.splice(0, 3, ...trio);
    return;
  }
}

function clearApproach(trio, length) {
  for (let s = -length; s < 0; s += 5) {
    const [a, b, c] = trio.map(h => at(h, s));
    if (Math.min(gap(a, b), gap(b, c), gap(c, a)) < 72) return false;
    for (const p of [a, b, c]) {
      if ((arena ? clearance(arena, p) : Math.min(p.x, p.y, width - p.x, height - p.y)) < DANGER + 7) return false;
    }
  }
  return true;
}

// Reserve an unchanged shot for the first .8 s under the new walls, including
// a committed reflector. Don't change a wall during a boost or while aiming.
function roomToChange() {
  if (drag || power || clearance(incoming, ball) < R + 8 ||
      clearance(incoming, target) < STAR + 10 || hazards.some(h => h.inside || h.join ||
        clearance(incoming, at(h)) < DANGER + 7 || clock < h.ready)) return false;
  const line = aim ? keyboardLine() : bar;
  if (line && (trim(incoming, line)?.half ?? 0) < line.half - .001) return false;
  const copies = hazards.map(h => ({ ...h }));
  let clear = true;
  travel({ ...ball }, SPEED * .8, line, (p, hit, moved, step) => {
    // Existing flat rails can still bank. Leave a margin at each new slope.
    if (clearance(incoming, p, true) < R + 2) clear = false;
    for (const h of copies) {
      advance(h, patrolDistance(h, step / SPEED, true), target);
      if (gap(p, at(h)) < R + DANGER + 9) clear = false;
    }
    return clear;
  });
  return clear;
}

// Queue at a pickup so every new star already fits the incoming outline.
// Keep the current court live during the warning, with no pause or time cost.
function stageCourt() {
  if (!incoming || remaining < 4) return;
  if (!warningAt) {
    // Only the later coordinated patrols fit the pointed ends.
    if (hazards.length < 3 || clock - changedAt < 6 ||
        hazards.some(h => h.join || clock < h.ready || (incoming.level === 2 && !h.round))) return;
    warningAt = clock;
  }
  if (clock - warningAt < 1.5 || !roomToChange()) return;
  arena = incoming;
  incoming = null;
  warningAt = 0;
  changedAt = clock;
}

// On the pointed court the two long banks span 120..432 in either orientation.
// A single 88-unit strip reverses smoothly, leaving 30 clean units at each end.
const STRIP_HALF = 44;
const stripCenter = () => 276 + 82 * Math.sin(strip.age * .72);
function stageStrip() {
  if (daily || points < 44 || arena?.level !== 2 || strip?.active ||
      power || drag || remaining < 6 || hazards.some(h => h.join)) return;
  if (!strip) {
    strip = { side: along(ball) < 180 ? 360 : 0, age: 0, active: false, hit: -1 };
  }
  // Only arm across the court, after a full amber preview. No existing shot,
  // even through a reflector, can cross that distance in the next .75 seconds.
  if (strip.age >= 1.6 && Math.abs(along(ball) - strip.side) >= R + SPEED * .75) {
    strip.active = true;
  }
}

function strikeStrip(p) {
  if (strip.touching || Math.abs(along(p) - strip.side) > R + .001 ||
      Math.abs(across(p) - stripCenter()) > STRIP_HALF) return;
  strip.touching = true;
  strip.hit = strip.age;
  hazardHits++;
  changeTime(-1, p);
  play('hazard', p.x / width);
}

const patrolRound = () => points >= 24 ? 1 + Math.floor((points - 24) / 8) : 0;

function stagePatrols() {
  nextEntry = clock + (warningAt ? .12 : .25);
  const round = patrolRound();
  stageCourt();
  // A stale reflector can pin a corner. Give a due patrol its turn, then
  // announce the bank again once that hand-off finishes.
  if (warningAt && clock - warningAt >= 6) {
    const due = round ? hazards[0].round !== round : points >= 20 && !hazards[2].pattern;
    if (due) warningAt = 0;
  }
  if (warningAt || (arena && clock - changedAt < 1)) return;
  stageStrip();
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
  // From 24 stars, change the shared route every eight pickups.
  if (round && hazards.length === 3) {
    if (hazards[0].round !== round && !hazards.some(h => h.join)) arrange(round);
    return;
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

// The landing spot stays fixed. The collectible glides on the same clock as
// patrols, then waits at the original, reachable spot.
function starAt(ahead = 0, goal = target) {
  const g = goal.glide;
  if (!g || ahead >= g.left) return goal;
  const t = (g.left - ahead) / GLIDE_TIME, f = t * t * (3 - 2 * t);
  return court(along(goal) + g.u * f, across(goal) + g.v * f);
}

// Reserve the whole segment for the existing patrol turn-back rule. A rotor
// can't cut across the next part of the route, even mid-drag or after a bank.
function trackGap(p, goal) {
  const g = goal.glide;
  if (!g) return gap(p, goal);
  const u = along(p) - along(goal), v = across(p) - across(goal);
  const t = clamp((u * g.u + v * g.v) / (GLIDE_LENGTH * GLIDE_LENGTH), 0, 1);
  return Math.hypot(u - t * g.u, v - t * g.v);
}

// Try one ordinary, unboosted shot at the predicted intercept. Use the real
// clipped reflector and copied patrols so both legs of the bank must be clear.
function canIntercept(goal, turn) {
  const lead = starAt((turn.moved + gap(turn, goal) - STAR - R) / SPEED, goal);
  const leg = gap(turn, lead);
  if (leg <= STAR + R) return false;
  // The normal bisects the incoming direction and the reversed outgoing one.
  const dx = turn.vx - (lead.x - turn.x) / leg, dy = turn.vy - (lead.y - turn.y) / leg;
  const n = Math.hypot(dx, dy);
  if (n < .15) return false;
  const line = trim(arena, { x: turn.x + (R + 3) * dx / n, y: turn.y + (R + 3) * dy / n,
    vx: -dy / n, vy: dx / n, half: 32 });
  if (!line || line.half < 16) return false;
  const copies = hazards.map(h => ({ ...h }));
  let reflected = false, caught = false;
  travel({ ...ball }, SPEED * GLIDE_TIME, line, (p, hit, moved, step) => {
    if (hit === 'line') reflected = true;
    for (const h of copies) {
      advance(h, patrolDistance(h, step / SPEED, true), goal);
      if (gap(p, at(h)) < R + DANGER + 9) return false;
    }
    caught = reflected && gap(p, starAt(moved / SPEED, goal)) < STAR + R - 3;
    return !caught;
  });
  return caught;
}

function maybeGlide(goal, turn, coast) {
  // Wait out tight clocks and pending route changes. A skipped opportunity
  // keeps the same star and random stream, and can be retried next pickup.
  if (!survival || daily || points < nextGlideScore || remaining < 6 || warningAt ||
      hazards.length !== 3 || hazards.some(h => !h.pattern || (h.round || 0) !== patrolRound())) return goal;
  const approach = Math.atan2(across(turn) - across(goal), along(turn) - along(goal));
  // Prefer crossing the shot, then try 30 degrees to either side.
  for (const tilt of [3, -3, 2, -2, 4, -4]) {
    const angle = approach + tilt * Math.PI / 6;
    const glide = { u: GLIDE_LENGTH * Math.cos(angle), v: GLIDE_LENGTH * Math.sin(angle), left: GLIDE_TIME };
    const moving = { ...goal, glide };
    const start = starAt(0, moving), distance = gap(start, ball);
    // Both ends fit, so the full segment fits the convex banks, even on resize.
    if (Math.min(start.x, start.y, width - start.x, height - start.y) < 40 ||
        (arena && clearance(arena, start) < STAR + 12) ||
        (incoming && clearance(incoming, start) < STAR + 12) ||
        distance < 100 || distance > 310 ||
        coast.some(p => trackGap(p, moving) < STAR + R + 6) ||
        hazards.some(h => trackGap(at(h), moving) < 80 || !clearJoin(h, moving))) continue;

    if (canIntercept(moving, turn)) return moving;
  }
  return goal;
}

function nextGoal() {
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Allow time for a stroke. The approach can bank off a wall before the turn.
  const budget = SPEED * clamp(remaining - .2, .8, 2.05);
  const bounds = incoming || arena;
  const coast = [], turns = [];
  travel({ ...ball }, 240, bar, (p, contact, moved) => {
    if (moved % 12 === 0) coast.push({ x: p.x, y: p.y });
    const extra = survival && points >= 12 && (moved === 56 || moved === 196);
    // A diagonal can open another safe return between two of the usual turns.
    const angled = bounds && (moved === 40 || moved === 126 || moved === 220);
    if (moved === 92 || moved === 150 || extra || angled) {
      turns.push({ ...p, moved });
    }
  });
  const sample = daily ? dailyStream(points) : Math.random;
  let best, cost = Infinity;
  // Smaller courts get a denser fallback grid, including the ends and flanks.
  const cols = bounds ? 9 : 5, rows = bounds ? 13 : 7;
  for (let i = -24; i < cols * rows; i++) {
    const u = i < 0 ? sample() : i % cols / (cols - 1);
    const v = i < 0 ? sample() : Math.floor(i / cols) / (rows - 1);
    const goal = daily ? court(44 + 272 * u, 44 + 464 * v) :
      { x: 44 + (width - 88) * u, y: 44 + (height - 88) * v };
    if (bounds && clearance(bounds, goal) < STAR + 12) continue;
    const d = distance(ball, goal);
    if (d < 100 || hazards.some(h => gap(at(h), goal) < 90 || !clearJoin(h, goal)) ||
        coast.some(p => distance(p, goal) < STAR + R + 5)) continue;
    for (const turn of turns) {
      const leg = distance(turn, goal);
      const needed = turn.moved + leg - STAR - R;
      const miss = Math.max(0, needed - budget, d - 310, Math.min(160, budget * .58) - d);
      if (miss >= cost) continue;
      const penalty = miss + (riskyShot(turn, goal, leg) ? 150 : 0);
      if (!penalty) return maybeGlide(goal, turn, coast);
      if (penalty < cost) { cost = penalty; best = goal; }
    }
  }
  return best;
}

function hitStar(star) {
  effects.push({ ...star, color: gold, age: 0, size: 51, kind: 'star', life: variant ? PICKUP_TIME : .4 });
  if (variant) play('star', star.x / width);
  score.textContent = digits(++points);
  score.parentElement.classList.add('pop');
  if (single && points === 1) hazards.push(patrol(138, 180));
  if (survival && points > 1) {
    const combo = banked && clock <= bankUntil;
    changeTime(BONUS + (combo ? 1 : 0), star, combo);
    nextEntry = 0;
  }

  bankUntil = -1;
  banked = false;
  alternate.hidden = true;
  if (variant) {
    if (survival && !daily && !incoming) {
      if (!arena && points >= 18) incoming = makeCourt(1, width, height);
      else if (arena?.level === 1 && points >= 28) incoming = makeCourt(2, width, height);
    }
    target = nextGoal();
    if (target.glide) nextGlideScore = points + 4;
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
function travel(p, distance, line, visit, onBank) {
  for (let moved = 0; moved < distance;) {
    const step = Math.min(2, distance - moved);
    moved += step;
    let contact = '';
    if (arena) {
      if (rebound(arena, p, step, R, onBank)) contact = 'wall';
    } else {
      p.x += p.vx * step;
      p.y += p.vy * step;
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
  if (strip) {
    if (remaining === 0) return false;
    strip.age += step / (1 + power) / SPEED;
    if (Math.abs(along(p) - strip.side) > R + 2) strip.touching = false;
  }
  for (const h of hazards) {
    moveHazard(h, step / (1 + power));
    if (remaining === 0) return false;
  }
  if (contact === 'line') {
    const surge = boostUntil > clock;
    if (surge) [boostUntil, surgeUntil] = reflectedBoost(boostUntil, clock);
    if (survival && points) {
      bankUntil = clock + 2.5;
      banked = false;
    }
    effects.push({ ...p, color: surge ? lime : mint, age: 0, size: 32, kind: 'line', line: bar, surge });
    if (variant) play(surge ? 'surge' : 'line', p.x / width, Math.abs(p.vx * bar.vy - p.vy * bar.vx));
    bar = null;
    if (drag) drag.used = true;
  } else if (contact) {
    if (variant && running) play('wall', p.x / width,
      Math.min(p.x, width - p.x) < R + 2 ? Math.abs(p.vx) : Math.abs(p.vy));
    const bank = clock <= bankUntil;
    if (bank) banked = true;
    effects.push({ x: p.x, y: p.y, color: bank ? mint : '#bdbaff', age: 0, size: 18 });
  }
  if (target.glide) {
    target.glide.left -= step / (1 + power) / SPEED;
    if (target.glide.left <= 0) target.glide = null;
  }
  const star = starAt();
  if (running && gap(star, p) <= STAR + R) hitStar(star);
  const tip = trail.at(-1);
  if (!tip || Math.hypot(tip.x - p.x, tip.y - p.y) >= 2) {
    trail.push({ x: p.x, y: p.y });
    while (trail.length > (power ? 52 : 30)) trail.shift();
  }
}

// Keep distinct scores only. Blocked storage still allows a best for this page.
function showResults() {
  if (!finish.hidden) return;
  const mode = daily ? 'Daily' : survival ? 'Survival' : single ? 'Hazard' : 'Classic';
  const key = 'ricochet-relay.scores.' + mode + (daily ? '.' + day : '');
  let bestScores = sessionBests.get(key) ?? [];
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) bestScores.push(...saved.slice(0, 5));
  } catch {}
  bestScores = [...new Set([...bestScores, points])]
    .filter(n => Number.isSafeInteger(n) && n >= 0).sort((a, b) => b - a).slice(0, 5);
  sessionBests.set(key, bestScores);
  let bestLabel = daily ? 'Daily best' : 'Personal best';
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
  runs++;
  summary.value = daily ? ['Ricochet Relay', 'Daily ' + day + ' UTC', result, duration].join(' · ') :
    ['Ricochet Relay v0.2', mode, result, duration,
    hazardHits + (hazardHits === 1 ? ' hazard hit' : ' hazard hits'),
    'Run ' + runs + ' this session', input, width < height ? 'portrait' : 'landscape'].join(' · ');
  summary.hidden = true;
  copy.hidden = false;
  copy.textContent = daily ? 'Copy daily result' : 'Copy run summary';
  alternate.className = '';
  header.append(alternate);
  alternate.hidden = !survival;
  finish.hidden = false;
  retry.focus({ preventScroll: true });
}

copy.onclick = async () => {
  const run = runs;
  try {
    await navigator.clipboard.writeText(summary.value);
    if (!finish.hidden && runs === run) copy.textContent = 'Copied';
  } catch {
    if (finish.hidden || runs !== run) return;
    copy.hidden = true;
    summary.hidden = false;
    summary.focus({ preventScroll: true });
    summary.select();
  }
};

function frame(now) {
  if (paused) return;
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
    power = boostPower(clock, boostUntil, surgeUntil);
    const speed = (running ? SPEED : 155) * (1 - .7 * slow) * (1 + power);
    if (survival && points >= 3 && clock >= nextEntry && !slow) stagePatrols();
    travel(ball, speed * elapsed, bar, onStep, strip?.active ? strikeStrip : null);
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
  if (remaining > 0) frameId = requestAnimationFrame(frame);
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
    travel({ ...ball }, 190, trim(arena, full), (q, contact) => {
      if (contact !== 'line') return;
      middle = clamp((q.x - drag.x) * vx + (q.y - drag.y) * vy, half, length - half);
      return false;
    });
  }
  const next = trim(arena, { x: drag.x + vx * middle, y: drag.y + vy * middle, vx, vy, half });
  if (!next) return;
  drag.placed = true;
  bar = next;
  running = true;
}

canvas.onpointerdown = e => {
  if (paused || e.button !== 0 || drag || remaining <= 0) return;
  e.preventDefault();
  if (variant) unlock();
  input = e.pointerType || 'pointer';
  canvas.blur();
  canvas.setPointerCapture(e.pointerId);
  aim = null;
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
      boostUntil = clock + BOOST;
      boostLimit = boostUntil + 2 * REBOUND;
      play('boost', ball.x / width);
      effects.push({ x: ball.x, y: ball.y, color: '#80ebff', age: 0, size: 36, kind: 'boost' });
    }
  }
  drag = null;
};
canvas.onpointercancel = e => {
  if (drag?.id !== e.pointerId) return;
  if (variant && drag.placed) bar = null;
  drag = null;
};
canvas.onlostpointercapture = e => {
  if (drag?.id === e.pointerId) drag = null;
};
canvas.oncontextmenu = e => e.preventDefault();

function keyboardLine() {
  const { x, y } = travel({ ...ball }, aim.distance);
  return trim(arena, { x, y, vx: Math.cos(aim.angle), vy: Math.sin(aim.angle), half: 57 });
}
function keyboardAim() {
  aim ??= { angle: 0, distance: 94 };
}
alternate.onclick = e => {
  e.preventDefault();
  if (!survival || alternate.hidden) return;
  startRun(daily ? 'survival' : 'daily');
  if (e.detail === 0) canvas.focus({ preventScroll: true });
  else alternate.blur();
};
canvas.onfocus = () => { if (!bar && remaining > 0 && canvas.matches(':focus-visible')) keyboardAim(); };
window.addEventListener('keydown', e => {
  if (paused || e.target.closest?.('button') || e.altKey || e.ctrlKey || e.metaKey || drag || remaining <= 0) return;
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
  if (paused) return;
  reset();
  if (variant) { pauseAudio(false); unlock(); }
  if (e.detail === 0) canvas.focus({ preventScroll: true });
};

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
  for (let side = 0; side < (arena ? arena.edges.length : 4); side++) {
    const edge = arena?.edges[side];
    if (edge) {
      ctx.save();
      ctx.translate(edge.x, edge.y);
      ctx.rotate(edge.angle);
    }
    const length = edge ? edge.length : side % 2 ? height : width;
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
    if (edge) ctx.restore();
    else {
      ctx.translate(length, -3 * pressure);
      ctx.rotate(Math.PI / 2);
    }
  }
  ctx.restore();
}

// Draw from the same center as the contact test. Local positive y is inbounds.
function paintStrip() {
  const origin = court(strip.side, stripCenter());
  const tangent = court(0, 1), inward = court(strip.side ? -1 : 1, 0);
  const half = STRIP_HALF;
  ctx.save();
  ctx.transform(tangent.x, tangent.y, inward.x, inward.y, origin.x, origin.y);
  if (strip.active) {
    const hot = !quiet.matches && strip.age - strip.hit < .16;
    glow(0, 0, hot ? 80 : 52, '#ff393a');
    ctx.fillStyle = '#ff3049';
    ctx.fillRect(-half, 0, 2 * half, 11);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-half, 0, 2 * half, 11);
    ctx.clip();
    for (let i = -half; i < half + 10; i += 14) {
      segment(i, 0, i - 9, 11, hot ? '#fff' : '#ffdd68', 5);
    }
    ctx.restore();
    segment(-half, 11, half, 11, hot ? '#fff' : '#ff8872', 2);
  } else {
    ctx.fillStyle = '#542743';
    ctx.fillRect(-half, 0, 2 * half, 9);
    ctx.setLineDash([6, 6]);
    segment(-half, 8, half, 8, '#ffbc4a', 2.5);
    ctx.setLineDash([]);
  }
  for (const x of [-half, half]) segment(x, 0, x, 13, '#ffedac', 3);
  ctx.restore();
}

function paintCourt() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (arena) paintRails(ctx, arena, false, 0, pressure);
  if (warningAt) paintRails(ctx, incoming, true, quiet.matches ? 0 : clock - warningAt, pressure);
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
  if (!arena) for (const cornerX of [0, width]) for (const cornerY of [0, height]) {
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
  const { x, y } = starAt();
  if (target.glide) {
    // The gold track ends at the resting point, never at a second collectible.
    const g = target.glide, d = court(g.u / GLIDE_LENGTH, g.v / GLIDE_LENGTH);
    const left = gap(target, { x, y });
    if (left > 35) {
      segment(x - d.x * 34, y - d.y * 34, target.x, target.y, '#ffde70be', 2);
      disk(target.x, target.y, 3, '#ffec8c');
    }
    if (!quiet.matches) for (const s of [-1, 1]) {
      const a = x + d.x * 29 - s * d.y * 8, b = y + d.y * 29 + s * d.x * 8;
      const tail = 19 * Math.sin(Math.PI * g.left / GLIDE_TIME);
      segment(a, b, a + d.x * tail, b + d.y * tail, '#fff499cb', 2.4);
    }
  }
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
  let bounce = 0, flight = 0, until = boostUntil, surge = surgeUntil;
  travel({ ...ball }, line ? 420 : 164, line, (p, contact, moved, step) => {
    if (!bounce && moved > 190) return false;
    if (target.glide) {
      const now = clock + flight;
      flight += step / SPEED / (1 + boostPower(now, until, surge));
      if (contact === 'line') [until, surge] = reflectedBoost(until, now);
    }
    if (gap(starAt(flight), p) <= STAR + R) return false;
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
  glow(0, 0, (e.surge ? 96 : 76) * force, e.surge ? lime : '#17ffec');
  if (e.surge) {
    // Paired pressure fronts spread from the struck face, away from the shot.
    ctx.globalAlpha = fade * fade;
    for (const r of [19, 33]) {
      ring(0, 0, r + 75 * (1 - fade ** 3), lime, 4 * fade, .18, Math.PI - .18);
    }
    ctx.globalAlpha = fade ** 3;
  }
  for (const side of [-1, 1]) {
    const end = side * half - offset;
    ctx.beginPath();
    ctx.moveTo(0, bend);
    ctx.quadraticCurveTo(end * .45, bend, end, 0);
    ctx.strokeStyle = e.surge ? '#91ff56a0' : '#46ffe66e';
    ctx.lineWidth = 18 * fade;
    ctx.stroke();
    ctx.strokeStyle = '#e5fffd';
    ctx.lineWidth = 6 * fade;
    ctx.stroke();
    ring(end, 0, 5 + 20 * t, e.color, 3 * fade);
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
    segment(dx * r, dy * r, dx * tip, dy * tip, i % 3 ? e.color : '#fff', 3.6 * fade);
  }
  ctx.restore();
}

// A short, directional burst under the active pieces. The rim takes the
// shock while the court and the player's aim stay still.
function paintDamage({ x, y, vx, vy, age }) {
  const t = age / .4, f = 1 - (1 - t) ** 3;
  ctx.save();
  if (t < .6) {
    ctx.globalAlpha = .85 * (1 - t / .6) ** 2;
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#ff364c';
    ctx.strokeRect(0, 0, width, height);
  }
  ctx.globalAlpha = (1 - t) ** 2;
  glow(x, y, 106, '#ff330d');
  ring(x, y, 20 + 56 * f, '#ff2e47', 14 * (1 - f) + 3);
  ring(x, y, 20 + 53 * f, '#ffcd69', 3.5);
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(vy, vx));
  ctx.globalAlpha = 1 - t * t;
  for (let i = 0; i < 14; i++) {
    const a = tau * i / 14 + .19;
    const r = 21 + f * (i % 3 ? 52 : 76);
    const tip = r + (1 - t) ** 2 * (i % 2 ? 19 : 30);
    const dx = Math.cos(a), dy = Math.sin(a);
    segment(dx * r + f * 20, dy * r, dx * tip + f * 20, dy * tip,
      i % 2 ? '#ff5341' : '#ffd579', 4 * (1 - t) + .3);
  }
  ctx.restore();
}

// Smaller facets for boost feedback.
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
  const surge = clock < surgeUntil;
  const boost = power > 0 || surge;
  const kick = impact && impact.age < .23;
  const hurt = kick && impact.kind === 'hazard';
  const accent = hurt ? '#ff532d' : surge ? lime : boost ? '#59e6ff' : '#fa5bb0';
  const core = hurt ? '#ffe17c' : surge ? '#eeff9f' : boost || kick ? '#d8fffa' : '#ffbdcb';
  for (let i = 0; i < trail.length; i++) {
    const a = trail[i], b = trail[i + 1] ?? ball;
    const f = (i + 1) / trail.length;
    ctx.globalAlpha = f;
    segment(a.x, a.y, b.x, b.y, accent, (boost ? 19 : 15) * f);
    if (f > .42) segment(a.x, a.y, b.x, b.y, core, (kick ? 14 : 9) * (f - .42));
  }
  ctx.globalAlpha = 1;
  const { x, y } = ball;
  if (boost && !quiet.matches) {
    for (const side of [-1, 1]) {
      const dx = x - ball.vy * 14 * side, dy = y + ball.vx * 14 * side;
      const length = surge ? 59 : Math.min(42 * power, 40);
      segment(dx - ball.vx * 7, dy - ball.vy * 7, dx - ball.vx * length, dy - ball.vy * length, surge ? core : '#a6faff', surge ? 2.8 : 1.7);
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
  glow(x, y, boost || kick ? 36 : 27, hurt || boost ? accent : kick ? mint : '#ffa8ef');
  disk(x, y, R + 1.6, hurt ? core : boost ? '#efffff' : kick ? '#b6fff5' : '#ffc9f1');
  disk(x, y, R, boost && !hurt ? accent : '#fff');
  if (boost && !hurt) disk(x - 2, y - 2.5, 4.5, '#ffffffbe');
  if (kick) ctx.restore();

  // Reflect the ball in the apron. Only the light moves, never the hit surface.
  if (width < height && !quiet.matches) {
    spill.style.transform = 'translateX(' + (100 * x / width - 50) + '%)';
    spill.style.color = accent;
    spill.style.opacity = .10 + .24 * y / height + (boost ? .14 : 0);
  } else spill.style.opacity = 0;
}

// Show the incoming shape during the approach. Cache the faint full track;
// only the short direction traces need to be predicted each frame.
let track;
function paintTracks(round) {
  if (track?.round !== round || track.width !== width) {
    const path = new Path2D(), kind = formation(round);
    // The three pinwheel hazards share a single orbit.
    for (let slot = 0; slot < (kind === 1 ? 1 : 3); slot++) {
      for (let i = 0; i < 72; i++) {
        const p = dance(round, slot, laps[kind] * i / 72);
        if (i === 0) path.moveTo(p.x, p.y);
        else path.lineTo(p.x, p.y);
      }
      path.closePath();
    }
    track = { round, width, path };
  }
  ctx.strokeStyle = '#ff9ba947';
  ctx.lineWidth = 1.25;
  ctx.stroke(track.path);
}

// A dashed approach shows the hand-off before the group settles. A short
// solid trace and a direction marker follow the same turns as collisions.
function paintFormation(h, x, y) {
  const preview = { ...h };
  ctx.save();
  ctx.strokeStyle = '#ff95acac';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  let marker;
  for (let step = 1; step <= 24; step++) {
    advance(preview, 4, target);
    const p = at(preview);
    if (step === 8) marker = p;
    ctx.lineTo(p.x, p.y);
  }
  if (h.join) ctx.setLineDash([4, 4]);
  ctx.stroke();
  disk(marker.x, marker.y, 2.8, '#ffadb9');
  ctx.restore();
}

function paintHazard(h) {
  const { x, y } = at(h);
  if (h.round) {
    paintFormation(h, x, y);
  } else if (!h.pattern) {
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

  // The rim stays fixed at the collision radius. Only the inner rotor
  // compresses along the hit, leaving the real boundary readable.
  const age = .85 + clock - h.ready;
  const struck = age < .22 && !quiet.matches;
  const phase = quiet.matches ? 0 : clock * 1.8 + h.lane;
  const pulse = .5 + .5 * Math.sin(phase * 3);
  glow(x, y, 41 + 4 * pulse, struck ? '#ff6732' : '#ff183d');
  disk(x, y, DANGER, struck ? '#ff6276' : '#d91240');
  const rim = 1.5 + pulse;
  ring(x, y, DANGER - rim / 2, struck ? '#fff2aa' : '#ff97a8', rim);
  ctx.save();
  ctx.translate(x, y);
  if (struck) {
    const dir = court(h.hit.x, h.hit.y);
    const angle = Math.atan2(dir.y, dir.x);
    const recoil = Math.cos(31 * age) * (1 - age / .22) ** 2;
    ctx.rotate(angle);
    ctx.translate(3 * recoil, 0);
    ctx.scale(1 - .42 * recoil, 1);
    ctx.rotate(-angle);
  }
  disk(0, 0, 17.7, '#550622');
  ctx.lineCap = 'butt';
  for (let i = 0; i < 6; i++) {
    const a = phase + i * tau / 6;
    ring(0, 0, 15.2, struck ? '#fff28c' : '#ff5265', 4.5, a, a + .76);
    ring(0, 0, 15.2, struck ? '#fffbd8' : '#ffaf98', 4.5, a + .56, a + .76);
  }
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 10 + pulse);
  core.addColorStop(0, struck ? '#ffb745' : '#f8114b');
  core.addColorStop(1, struck ? '#ff4423' : '#950029');
  disk(0, 0, 10 + pulse, core);
  ctx.restore();
}

function paintTime({ x, y, vx, vy, age, label, color, life, extra }) {
  const cost = label.startsWith('−');
  const offset = (extra ? 74 : cost ? 61 : 44) + (quiet.matches ? 0 : 16 * age);
  x += vx * offset;
  y += vy * offset;
  if (extra) {
    x = clamp(x, 40, width - 40);
    y = clamp(y - 8, 14, height - 30);
  } else if (cost) {
    x = clamp(x, 35, width - 35);
    y = clamp(y, 20, height - 20);
  }
  ctx.save();
  ctx.globalAlpha = Math.min(1, (life - age) * 4);
  if (cost) {
    const punch = quiet.matches ? 1 : 1 + .24 * Math.max(0, 1 - age / .21) ** 2;
    ctx.translate(x, y);
    ctx.scale(punch, punch);
    x = y = 0;
    segment(-14, 0, 14, 0, '#8b092f', 28);
    color = '#ffe8aa';
  }
  ctx.font = cost ? '900 22px system-ui' : '900 19px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#361538';
  ctx.fillStyle = color;
  ctx.strokeText(label, x, y);
  ctx.fillText(label, x, y);
  if (extra) {
    ctx.font = '900 13px system-ui';
    ctx.fillStyle = mint;
    ctx.strokeText('BANK +1s', x, y + 18);
    ctx.fillText('BANK +1s', x, y + 18);
  }
  ctx.restore();
}

// Keep the center and opening orbit clear. Draw under the guide and live pieces.
function paintOpeningHints() {
  const { x, y } = target;
  const narrow = width < height;
  const side = narrow ? 102 : 142;
  const limit = narrow ? 92 : 124;
  const rise = narrow ? 96 : 90;
  const scale = canvas.width / width / Math.min(devicePixelRatio, 2);
  ctx.save();
  ctx.font = `600 ${clamp(12 / scale, 15, 18)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#cfcdffca';
  ctx.fillText('Drag to draw a line.', x, y - rise, 164);
  ctx.fillText('Tap to boost.', x - side, y, limit);
  ctx.fillText('Avoid hazards.', x + side, y, limit);
  ctx.fillText('Every star adds time.', x, y + rise, 164);
  ctx.restore();
}

function draw() {
  paintCourt();
  if (strip) paintStrip();
  if (survival && points === 0) paintOpeningHints();
  let impact, pickup;
  // Limit overlapping bursts, and keep the active objects and aim on top.
  for (let i = Math.max(0, effects.length - BURST_LIMIT); i < effects.length; i++) {
    const effect = effects[i];
    if (effect.label) continue;
    if (variant && !quiet.matches) {
      if (effect.kind === 'hazard') {
        impact = effect;
        paintDamage(effect);
        continue;
      }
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
  if (hazards[0]?.round) paintTracks(hazards[0].round);
  for (const effect of effects) if (effect.label) paintTime(effect);
  for (const h of hazards) paintHazard(h);
  paintTarget(pickup);
  const line = aim ? keyboardLine() : bar;
  paintGuide(line);
  if (line) paintBar(line);
  if (drag && !drag.used && !bar) ring(drag.x, drag.y, 6, mint, 2);
  paintBall(impact);
}

// Browser menus switch modes in this document. Query updates are optional in
// embedded players, and never request a document from the hosting CDN.
function setModeURL(mode) {
  try {
    const url = new URL(location.href);
    for (const key of ['daily', 'survival', 'classic', 'hazards']) url.searchParams.delete(key);
    if (mode === 'daily') url.searchParams.set('daily', '1');
    history.replaceState(history.state, '', url);
  } catch {}
}

function startRun(mode, gesture = true) {
  daily = mode === 'daily';
  survival = daily || mode === 'survival';
  single = mode === 'hazards';
  variant = survival || single;
  duration = survival ? 30 : 45;
  rules = classicRules;
  if (variant) {
    enableSounds();
    if (survival) rules = rules.replace('in 45 seconds',
      'before time runs out. The first star starts the 30-second clock. Each later star adds three seconds, up to 40');
    else rules += ' The first star starts the clock.';
    if (survival) rules += ' Hit your line, then bank off a wall into a star within 2.5 seconds for one extra second.';
    rules += ' Tap to boost straight ahead. Hitting your line while boosted extends the boost and adds a short burst of speed. Each red rotor costs two seconds.';
  }
  instructions.textContent = rules;
  menu.play();
  paused = false;
  fit();
  reset();
  pauseAudio(!variant);
  if (gesture) {
    if (variant) unlock();
    setModeURL(mode);
  }
  if (document.hidden) pauseRun();
}

function stopRun() {
  paused = true;
  cancelAnimationFrame(frameId);
  lastFrame = drag = null;
  pauseAudio(true);
}
function pauseRun() {
  if (paused || remaining <= 0) return;
  stopRun();
  menu.pause();
}
function resumeRun() {
  if (!paused || main.hidden || document.hidden) return;
  menu.play();
  paused = false;
  lastFrame = null;
  if (variant) { pauseAudio(false); unlock(); }
  frameId = requestAnimationFrame(frame);
}
function showHome() {
  stopRun();
  menu.home();
  document.title = pageTitle;
  delete document.body.dataset.clock;
  setModeURL();
}
function interrupt() {
  if (main.hidden || paused) return;
  if (remaining > 0) pauseRun();
  else pauseAudio(true);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
window.addEventListener('pagehide', interrupt);

const menu = installMenu({ start: startRun, pause: pauseRun, resume: resumeRun, home: showHome, sessionBests });
if (initialMode) startRun(initialMode, false);
else menu.home();
new ResizeObserver(() => { if (!main.hidden) fit(); }).observe(main);

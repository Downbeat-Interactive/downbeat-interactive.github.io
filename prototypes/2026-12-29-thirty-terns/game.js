import { W, H, HOME, GATE, DT, COUNT, SECONDS, STROKE, launch, blow, step,
  fronts, BAND, frontY } from './flight.js';
import { paintCoast } from './coast.js';

const main = document.querySelector('main');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const time = document.querySelector('time');
const count = document.querySelector('#count');
const finish = document.querySelector('#finish');
const panel = document.querySelector('#panel');
const retry = document.querySelector('#retry');
const restart = document.querySelector('#restart');
const picker = document.querySelector('#route');
const hint = document.querySelector('#hint');
const guides = {
  islands: 'Drag to split, then reunite between the lights.',
  narrows: 'Drag the outer birds inward through each bend.',
  crosswind: 'Drag against the arrows as birds enter each band.'
};
const best = {};
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const mid = W / 2;
let flight, wide, drag, ribbons, last, carry, frameId, chart;

function fit() {
  const free = main.clientHeight - document.querySelector('header').offsetHeight -
    document.querySelector('footer').offsetHeight - 2 * parseFloat(getComputedStyle(main).gap);
  wide = main.clientWidth > free;
  const [w, h] = wide ? [H, W] : [W, H];
  const scale = Math.min(main.clientWidth / w, free / h);
  main.style.setProperty('--w', scale * w + 'px');
  main.style.setProperty('--h', scale * h + 'px');
  const pixels = Math.min(devicePixelRatio, 2) * scale;
  canvas.width = Math.round(w * pixels);
  canvas.height = Math.round(h * pixels);
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  if (wide) { ctx.translate(H, 0); ctx.rotate(Math.PI / 2); }
  if (chart?.route !== flight.route || chart.wide !== wide ||
      chart.image.width !== canvas.width || chart.image.height !== canvas.height) {
    chart = paintCoast(ctx, flight.route, wide);
  }
  drag = null;
  draw();
}

function point(event) {
  const r = canvas.getBoundingClientRect();
  const u = (event.clientX - r.left) / r.width, v = (event.clientY - r.top) / r.height;
  return wide ? { x: v * W, y: (1 - u) * H } : { x: u * W, y: v * H };
}

canvas.onpointerdown = e => {
  if (drag || e.button !== 0 || !panel.hidden) return;
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, path: [point(e)], budget: STROKE, time: flight.ticks };
  ribbons.push(drag);
  if (ribbons.length > 6) ribbons.shift();
};

function stroke(e) {
  if (drag?.id !== e.pointerId || !drag.budget) return;
  const a = drag.path.at(-1), b = point(e);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 2) return;
  const used = blow(flight, a, b, drag.budget);
  drag.budget -= used;
  drag.path.push({ x: a.x + (b.x - a.x) * used / d, y: a.y + (b.y - a.y) * used / d });
  drag.time = flight.ticks;
}
canvas.onpointermove = stroke;
canvas.onpointerup = e => {
  stroke(e);
  if (drag?.id === e.pointerId) drag = null;
};
canvas.onpointercancel = canvas.onlostpointercapture = e => {
  if (drag?.id === e.pointerId) drag = null;
};
canvas.oncontextmenu = e => e.preventDefault();

function line(points, color, width) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  if (width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}
function dot(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// The background and overlays all use the same unrotated course space.
function glint(x, y, r, color) {
  line([[x, y - r], [x + r * .23, y - r * .2], [x + r * .78, y], [x + r * .19, y + r * .2],
    [x, y + r], [x - r * .19, y + r * .2], [x - r * .78, y], [x - r * .23, y - r * .2]], color);
}

function weather(front, t) {
  const { side } = front;
  const a = frontY(front, 0, t), b = frontY(front, W, t);
  const upper = [[0, a - BAND], [W, b - BAND]];
  const lower = [[W, b + BAND], [0, a + BAND]];
  const sky = ctx.createLinearGradient(0, a - BAND, a - b, a + BAND);
  sky.addColorStop(0, '#b6c7ff69');
  sky.addColorStop(.5, '#6069c590');
  sky.addColorStop(1, '#b6c7ff69');
  line([...upper, ...lower], sky);
  line(upper, '#c5dfffac', 1.6);
  line(lower, '#c5dfffac', 1.6);
  const shift = quiet.matches ? 0 : t * 58 * side;
  for (let i = 0; i < 6; i++) {
    const x = ((i * 88 + shift) % 528 + 528) % 528 - 48;
    const y = frontY(front, x, t) + (i % 2 ? 12 : -12);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(-37, 5);
    ctx.bezierCurveTo(-17, -8, -9, 0, 17, 0);
    ctx.strokeStyle = '#d9f2fdbe';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    line([[6, -9], [17, 0], [6, 9]], '#ecf9ff', 3.3);
    line([[-24, 8], [-11, 6]], '#e0efffa6', 1.5);
    line([[-15, -9], [-4, -8]], '#e0efffa6', 1.5);
    ctx.restore();
  }
}

function inlet(t) {
  const lastSafe = flight.bursts.findLast(p => p.safe);
  const flare = !quiet.matches && lastSafe ? Math.max(0, 1 - (flight.ticks * DT - lastSafe.time) * 4) : 0;
  // Moving reflections behind the scoring line lead into the bay.
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const x = mid + Math.sin(i * 7.9) * (i % 3 * 16 + 13);
    const y = i * 3.1 + Math.sin(t + i) * 2;
    const length = 7 + Math.sin(t * 2 + i * 3) * 5;
    ctx.moveTo(x - length, y);
    ctx.lineTo(x + length, y);
  }
  ctx.strokeStyle = '#fffbd955';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const gate = [[mid - GATE, HOME], [mid + GATE, HOME]];
  line(gate, '#ffcd606b', 9 + 4 * flare);
  ctx.setLineDash([5, 6]);
  line(gate, '#fff8af', 2.8);
  ctx.setLineDash([]);
  for (const side of [-1, 1]) {
    const x = mid + side * GATE;
    const pulse = (1 + Math.sin(t * 3)) / 2;
    dot(x, HOME, 11, '#153b40');
    dot(x, HOME, 8.5, '#ff893d');
    dot(x, HOME, 6.4, '#ffda69');
    dot(x, HOME, 4, '#fffee1');
    dot(x, HOME, 16 + 4 * pulse + 6 * flare, '#ffed7530');
    glint(x, HOME, 10 + 4 * pulse + 4 * flare, '#fffde9');
  }
}

function channel(t) {
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(chart.image, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.clip(chart.sea, 'evenodd');
  // Sparse tidal ripples and foam stay outside the land silhouettes.
  ctx.beginPath();
  for (let i = 0; i < 99; i++) {
    const x = i * 127.76 % W + 5 * Math.cos(1.2 * t + i);
    const y = (i * 191.2 + 12 * Math.sin(i * 47) - t * (6 + i % 4) + H) % H;
    const r = 4 + 3.7 * Math.sin(i * 2 + t * 1.4);
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x, y - 2, x + r, y - .7);
  }
  ctx.strokeStyle = '#baefe53d';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.setLineDash([11, 6, 3, 18, 22, 10]);
  ctx.lineDashOffset = t * 7;
  ctx.strokeStyle = '#f4fff687';
  ctx.lineWidth = 10 + 3 * Math.sin(2.2 * t);
  ctx.stroke(chart.rim);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  if (flight.route === 'crosswind') {
    for (const front of fronts) weather(front, flight.ticks * DT);
  } else {
    const lanes = flight.route === 'islands'
      ? [[mid - 112, 358, 0], [mid + 112, 358, 0]]
      : [[257, 445, .45], [215, 312, -.65], [158, 191, .3]];
    for (const [x, y, angle] of lanes) {
      ctx.save();
      ctx.translate(x, y + Math.cos(t * 2) * 2);
      ctx.rotate(angle);
      for (const v of [0, 11]) line([[-9, v], [0, v - 7], [9, v]], '#b9f5df85', 2.4);
      ctx.restore();
    }
  }
  ctx.restore();
  inlet(t);
}

function wind(ribbon) {
  const f = (flight.ticks - ribbon.time) * DT / .61;
  const path = ribbon.path;
  if (f >= 1 || path.length < 2) return;
  const head = path.at(-1), prev = path.at(-2), tail = path[0];
  const angle = Math.atan2(head.y - prev.y, head.x - prev.x);
  const spread = quiet.matches ? 0 : f;
  ctx.save();
  ctx.globalAlpha = (1 - f) ** 1.6;
  ctx.translate(Math.cos(angle) * spread * 13, Math.sin(angle) * spread * 13);
  // Keep curves in a bent gesture.
  ctx.beginPath();
  ctx.moveTo(tail.x, tail.y);
  for (const p of path) ctx.lineTo(p.x, p.y);
  ctx.strokeStyle = '#75f9d445';
  ctx.lineWidth = 13 + 16 * spread;
  ctx.stroke();
  ctx.strokeStyle = '#fffbd9';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.translate(head.x, head.y);
  ctx.rotate(angle);
  const reach = Math.min(54, STROKE - ribbon.budget);
  for (const side of [-1, 1]) {
    const h = side * (9 + 13 * spread);
    const tip = side > 0 ? -3 : 6;
    ctx.beginPath();
    ctx.moveTo(-reach, h * .4);
    ctx.bezierCurveTo(-reach * .55, h, tip + 6, h * .6, tip, h * 1.43);
    ctx.quadraticCurveTo(tip - 4, h * 1.85, tip - 7, h * 1.29);
    ctx.strokeStyle = '#a4ffe5';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
  glint(0, 0, 5, '#fffde2');
  ctx.restore();
}

// Reuse wing silhouettes for the whole flock, including their shadows.
const poses = Array.from({ length: 16 }, (_, i) => {
  const beat = Math.sin(i * Math.PI / 8);
  const span = 11.6 + 1.4 * beat;
  const sweep = 3.5 - 4.2 * beat;
  const bird = new Path2D();
  const mantle = new Path2D();
  for (const s of [-1, 1]) {
    const x = span * s;
    bird.moveTo(0, -2);
    bird.quadraticCurveTo(5 * s, -7, x, sweep);
    bird.quadraticCurveTo(6 * s, -1, 4 * s, 1);
    bird.lineTo(0, 3);
    bird.closePath();
    mantle.moveTo(2 * s, -1);
    mantle.quadraticCurveTo(6 * s, -4, x, sweep);
    mantle.lineTo(5 * s, -.1);
    mantle.closePath();
  }
  bird.moveTo(0, -6);
  bird.quadraticCurveTo(-3.5, -4, -1.5, 3);
  bird.lineTo(-3.4, 9);
  bird.lineTo(0, 5.6);
  bird.lineTo(3.4, 9);
  bird.lineTo(1.5, 3);
  bird.quadraticCurveTo(3.5, -4, 0, -6);
  return { bird, mantle };
});

// Visual state only. Mark the moment a wing clears the spray, never change
// a bird's course or credit a point for passing a cliff.
const skim = new WeakMap();
function tern(b, t) {
  const phase = b.phase + t * (9 + .72 * Math.sin(b.phase));
  const { bird, mantle } = poses[quiet.matches ? 1 : Math.floor(phase * 8 / Math.PI) % poses.length];
  const angle = Math.atan2(b.vx, -b.vy);
  const bank = Math.min(1, Math.abs(b.vx) / 86);
  if (!quiet.matches && b.y > 90 && b.y < 545) {
    if (chart.skimming(b)) skim.set(b, t);
    else if (skim.has(b)) {
      const life = (t - skim.get(b)) / .32;
      if (life > 1) skim.delete(b);
      else glint(b.x - 12 * Math.sin(angle), b.y + 12 * Math.cos(angle), 6 * (1 - life), '#8effe5');
    }
  }
  ctx.save();
  ctx.translate(b.x + 2.7, b.y + 5);
  ctx.rotate(angle);
  ctx.fillStyle = '#06294462';
  ctx.fill(bird);
  ctx.restore();
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(angle);
  ctx.scale(1 - bank * .16, 1);
  if (b.lift > .05) {
    const length = b.lift * 19;
    ctx.globalAlpha = .8 * b.lift;
    line([[0, 5], [-2, 8], [0, 10 + length], [2, 8]], '#7affde');
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#09294270';
  ctx.lineWidth = 1.25;
  ctx.stroke(bird);
  ctx.fillStyle = b.lift > .2 ? '#ffe38b' : '#fffdf0';
  ctx.fill(bird);
  ctx.fillStyle = b.lift > .2 ? '#ffb44d' : '#bddeeb';
  ctx.fill(mantle);
  dot(0, -4.5, 1.85, '#0c2430');
  line([[0, -9], [-1.5, -5], [1.5, -5]], '#ff8b37');
  ctx.restore();
}

function burst(p, t) {
  const f = (t - p.time) / .42;
  if (f >= 1) return;
  const travel = quiet.matches ? 0 : 1 - (1 - f) ** 2;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = 1 - f;
  if (p.safe) {
    ctx.strokeStyle = '#fff3a3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 + 12 * travel, 3 + 6 * travel, 0, 0, 2 * Math.PI);
    ctx.stroke();
    glint(0, -4 - 30 * travel, 8, '#fffdd6');
    for (const side of [-1, 1]) dot(side * (5 + 9 * travel), -9 - 10 * travel, 2, '#ffdf79');
  } else {
    for (let i = 0; i < 5; i++) {
      ctx.rotate(2 * Math.PI / 5);
      const d = 5 + 13 * travel;
      line([[0, d], [2.8, d + 4], [1, d + 8], [-1.5, d + 4]], i % 2 ? '#ffb077' : '#ff7f63');
    }
  }
  ctx.restore();
}

function draw() {
  const t = flight.ticks * DT;
  ctx.lineCap = ctx.lineJoin = 'round';
  channel(quiet.matches ? 0 : t);
  for (const r of ribbons) wind(r);
  for (const p of flight.bursts) burst(p, t);
  for (const b of flight.birds) tern(b, t);
}

function frame(now) {
  carry += Math.min(.25, (now - (last ?? now)) / 1000);
  last = now;
  while (carry >= DT && flight.ticks < flight.seconds / DT) {
    step(flight);
    carry -= DT;
  }
  draw();
  const left = flight.seconds - Math.floor(flight.ticks * DT);
  const label = left < 5 || flight.home ? flight.home + ' landed' : flight.birds.length + ' aloft';
  if (count.textContent !== label) {
    count.textContent = label;
    if (flight.home && !quiet.matches) {
      count.animate([{ color: '#ffdb73', transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 190);
    }
  }
  const clock = '0:' + String(left).padStart(2, '0');
  if (time.textContent !== clock) time.textContent = clock;
  const settled = !flight.birds.length && flight.ticks * DT >= Math.max(SECONDS, flight.bursts.at(-1).time + .42);
  if (left && !settled) frameId = requestAnimationFrame(frame);
  else land();
}

function land() {
  const { route, home } = flight;
  best[route] = Math.max(home, best[route] || 0);
  try {
    const key = 'thirty-terns:' + route;
    const saved = Number(localStorage.getItem(key));
    if (Number.isInteger(saved) && saved <= COUNT) best[route] = Math.max(saved, best[route]);
    localStorage.setItem(key, best[route]);
  } catch { /* Scores still work without local storage. */ }
  drag = null;
  count.textContent = home + ' landed';
  time.textContent = '0:00';
  restart.hidden = picker.hidden = true;
  document.querySelector('#record').textContent = picker.textContent + ' · Best ' + best[route] + ' / ' + COUNT;
  document.querySelector('#result').textContent = home + ' of ' + COUNT + ' landed';
  panel.classList.toggle('perfect', home === COUNT);
  panel.classList.add('done');
  panel.hidden = finish.hidden = false;
  retry.focus({ preventScroll: true });
}

function start(route) {
  cancelAnimationFrame(frameId);
  const flying = !!route;
  flight = launch(route);
  ribbons = [];
  drag = last = null;
  carry = 0;
  count.textContent = COUNT + ' aloft';
  time.textContent = '0:' + flight.seconds;
  panel.classList.remove('done', 'perfect');
  panel.hidden = flying;
  finish.hidden = true;
  restart.hidden = picker.hidden = time.hidden = !flying;
  hint.textContent = guides[route] || 'Drag near the birds to guide all 30 between the lights.';
  if (flying) {
    picker.textContent = document.querySelector('[data-route="' + route + '"]').textContent.trim();
    frameId = requestAnimationFrame(frame);
  }
  fit();
}

for (const button of document.querySelectorAll('[data-route]')) {
  button.onclick = () => start(button.dataset.route);
}
retry.onclick = restart.onclick = () => start(flight.route);
picker.onclick = () => start();
document.addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !panel.hidden) return;
  if (e.key.toLowerCase() === 'r') start(flight.route);
  if (e.key === 'Escape') start();
});
document.addEventListener('visibilitychange', () => { drag = last = null; });
new ResizeObserver(fit).observe(main);
start();

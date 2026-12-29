import { W, H, HOME, GATE, DT, COUNT, SECONDS, STROKE, launch, blow, step, rock, bank } from './flight.js';

const main = document.querySelector('main');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const time = document.querySelector('time');
const count = document.querySelector('#count');
const finish = document.querySelector('#finish');
const retry = document.querySelector('button');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const mid = W / 2;
let flight, wide, drag, ribbons, last, carry;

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
  drag = null;
  draw();
}

function point(event) {
  const r = canvas.getBoundingClientRect();
  const u = (event.clientX - r.left) / r.width, v = (event.clientY - r.top) / r.height;
  return wide ? { x: v * W, y: (1 - u) * H } : { x: u * W, y: v * H };
}

canvas.onpointerdown = e => {
  if (drag || e.button !== 0 || !finish.hidden) return;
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

function cliff(points, peak) {
  const loop = [...points, points[0]];
  line(loop, '#7de5c01a', 33);
  line(loop, '#86eed138', 15);
  line(loop, '#c0fff0aa', 6);
  const faces = ['#643947', '#92504b', '#c86d54', '#733948', '#492d40', '#a5554a'];
  for (let i = 0; i < points.length; i++) {
    const face = [loop[i], loop[i + 1], peak];
    line(face, faces[i % faces.length]);
    line(face, faces[i % faces.length], 1);
  }
  line(loop, '#ffaf79', 2.6);
  line(points.map(([x, y]) => [x * .6 + peak[0] * .4, y * .6 + peak[1] * .4]), '#3b2b3c');
}

function channel(t) {
  const water = ctx.createLinearGradient(0, 0, 0, H);
  water.addColorStop(0, '#428e8e');
  water.addColorStop(.4, '#136774');
  water.addColorStop(1, '#0f425b');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);

  // A sunlit inlet between two beacons. Only the line between them scores.
  const sun = ctx.createRadialGradient(mid, 17, 2, mid, 17, 202);
  sun.addColorStop(0, '#ffbc6eba');
  sun.addColorStop(1, '#ffb35e00');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, 222);
  for (let i = 0; i < 78; i++) {
    const x = (i * 149.7 + 16 * Math.sin(i)) % W;
    const y = ((i * 89.8 - t * (8 + i % 11)) % H + H) % H;
    line([[x, y], [x + 2, y - 6 - i % 15]], '#b0f3eb25', 1.5);
  }
  for (const side of [-1, 1]) {
    const x = mid + GATE * side;
    line([[mid + side * 210, 0], [x - side * 20, 0], [x + side * 4, 35],
      [x, HOME], [x + side * 32, 62], [x + side * 88, 74], [mid + side * 210, 56]], '#84b38f');
    line([[x, HOME], [x + side * 32, 62], [x + side * 88, 74], [mid + side * 210, 56]], '#ffe3a4', 4);
    dot(x, HOME, 11, '#ffcc603d');
    dot(x, HOME, 6, '#ffcf63');
    dot(x, HOME, 3, '#fffce4');
    cliff(bank.map(([y, w]) => [mid + (mid - w) * side, y]), [mid + side * 204, 343]);
    const lane = mid + side * 112;
    for (let i = 0; i < 2; i++) {
      const y = 362 + i * 13;
      line([[lane - 10, y], [lane, y - 7], [lane + 10, y]], '#b9f5df73', 2.4);
    }
  }
  ctx.setLineDash([5, 6]);
  line([[mid - GATE, HOME], [mid + GATE, HOME]], '#ffec9e', 3);
  ctx.setLineDash([]);
  ctx.save();
  ctx.translate(mid, HOME - 30);
  if (wide) ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#143e44';
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui';
  ctx.fillText('HOME', 0, 5);
  ctx.restore();

  const west = rock.map(([y, w]) => [mid - w, y]);
  const east = rock.slice(1, -1).reverse().map(([y, w]) => [mid + w, y]);
  cliff([...west, ...east], [mid + 12, 340]);
}

function wind(ribbon) {
  const f = (flight.ticks - ribbon.time) * DT / .66;
  const path = ribbon.path;
  if (f >= 1 || path.length < 2) return;
  const head = path.at(-1), tail = path[0];
  const angle = Math.atan2(head.y - tail.y, head.x - tail.x);
  ctx.save();
  ctx.globalAlpha = (1 - f) ** 1.5;
  ctx.translate(tail.x, tail.y);
  ctx.rotate(angle);
  const d = Math.hypot(head.x - tail.x, head.y - tail.y);
  for (const side of [-1, 0, 1]) {
    const y = side * (8 + (quiet.matches ? 0 : f * 18));
    const x = d * (1 - .13 * Math.abs(side)) + (quiet.matches ? 0 : f * 22);
    ctx.beginPath();
    ctx.moveTo(d * f * .6, y * .45);
    ctx.bezierCurveTo(d * .36, y * .45 + 5, x * .7, y * 1.8 - 5, x, y);
    ctx.strokeStyle = side ? '#a1ffef' : '#fffddd';
    ctx.lineWidth = side ? 2 : 4;
    ctx.stroke();
  }
  ctx.restore();
}

function tern(b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vx, -b.vy));
  const wing = quiet.matches ? 0 : Math.sin(t * 9 + b.phase);
  const span = 11 + 1.8 * wing;
  if (b.lift > 0) {
    ctx.globalAlpha = b.lift * .8;
    line([[0, 4], [0, 9 + b.lift * 18]], '#92ffdc', 2);
  }
  ctx.globalAlpha = 1;
  const feather = b.lift > .2 ? '#ffdf85' : '#fff9e3';
  for (const s of [-1, 1]) {
    const tip = [span * s, 3 + wing * 4];
    line([[0, -2], [5 * s, -4], tip, [5 * s, .5], [0, 2]], feather);
  }
  line([[0, -6], [-2.6, 8], [0, 5.5], [2.6, 8]], feather);
  dot(0, -4.6, 1.7, '#142f3b');
  line([[0, -8], [-1.3, -5], [1.3, -5]], '#ff934e');
  ctx.restore();
}

function draw() {
  const t = flight.ticks * DT;
  ctx.lineCap = ctx.lineJoin = 'round';
  channel(quiet.matches ? 0 : t);
  for (const r of ribbons) wind(r);
  for (const p of flight.bursts) {
    const f = (t - p.time) / .42;
    if (f >= 1) continue;
    ctx.globalAlpha = 1 - f;
    const ink = p.safe ? '#ffffa5' : '#ff9573';
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3, d = quiet.matches ? 6 : 3 + 16 * f;
      dot(p.x + d * Math.cos(angle), p.y + d * Math.sin(angle), 2.3, ink);
    }
    ctx.globalAlpha = 1;
  }
  for (const b of flight.birds) tern(b, t);
}

function frame(now) {
  carry += (now - (last ?? now)) / 1000;
  last = now;
  while (carry >= DT && flight.ticks < SECONDS / DT) {
    step(flight);
    carry -= DT;
  }
  draw();
  const left = SECONDS - Math.floor(flight.ticks * DT);
  const label = left < 5 || flight.home ? flight.home + ' home' : flight.birds.length + ' aloft';
  if (count.textContent !== label) count.textContent = label;
  const clock = '0:' + String(left).padStart(2, '0');
  if (time.textContent !== clock) time.textContent = clock;
  if (left) requestAnimationFrame(frame);
  else {
    count.textContent = flight.home + ' home';
    document.querySelector('#result').textContent = flight.home + ' of ' + COUNT + ' home';
    finish.hidden = false;
    retry.focus({ preventScroll: true });
  }
}

function start() {
  flight = launch();
  ribbons = [];
  drag = last = null;
  carry = 0;
  finish.hidden = true;
  fit();
  requestAnimationFrame(frame);
}
retry.onclick = start;
document.addEventListener('visibilitychange', () => { drag = last = null; });
new ResizeObserver(fit).observe(main);
start();

const main = document.querySelector('main');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const score = document.querySelector('#score');
const time = document.querySelector('#time');
const finish = document.querySelector('#finish');
const retry = document.querySelector('button');
const cue = document.querySelector('#cue span');
const touchCue = cue.textContent;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');

const R = 10, STAR = 25, DURATION = 45, SPEED = 222;
const mint = '#56ffdb', gold = '#fff364';
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const digits = n => String(n).padStart(2, '0');
let width = 360, height = 552;
let ball, target, points, remaining, running, bar, drag, aim;
let trail = [], effects = [], lastFrame, clock = 0;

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
  points = 0;
  remaining = DURATION;
  running = false;
  drag = bar = aim = null;
  effects = [];
  trail = [];
  score.textContent = '00';
  time.textContent = '0:' + DURATION;
  finish.hidden = true;
  cue.textContent = touchCue;
  lastFrame = null;
  requestAnimationFrame(frame);
}

function hitStar() {
  effects.push({ ...target, color: gold, age: 0, size: 51 });
  score.textContent = digits(++points);
  score.parentElement.classList.add('pop');
  // Keep the next shot within reach but never spawn it on the ball.
  do {
    target.x = 44 + Math.random() * (width - 88);
    target.y = 44 + Math.random() * (height - 88);
  } while (Math.hypot(target.x - ball.x, target.y - ball.y) < 190);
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
    if (visit?.(p, contact, moved) === false) break;
  }
  return p;
}

function onStep(p, contact) {
  if (contact === 'line') {
    effects.push({ x: p.x, y: p.y, color: mint, age: 0, size: 32 });
    bar = null;
    if (drag) drag.used = true;
  } else if (contact) {
    effects.push({ x: p.x, y: p.y, color: '#bdbaff', age: 0, size: 18 });
  }
  if (running && Math.hypot(target.x - p.x, target.y - p.y) <= STAR + R) hitStar();
  const tip = trail.at(-1);
  if (!tip || Math.hypot(tip.x - p.x, tip.y - p.y) >= 2) {
    trail.push({ x: p.x, y: p.y });
    if (trail.length > 30) trail.shift();
  }
}

function frame(now) {
  const dt = Math.max(0, (now - (lastFrame ?? now)) / 1000);
  lastFrame = now;
  clock += dt;
  if (remaining > 0) {
    const elapsed = Math.min(dt, remaining);
    // Give a moving hand a brief aiming window. The round clock stays in real time.
    const slow = drag && !drag.used ? clamp((drag.until - now) / 240, 0, 1) : 0;
    const speed = (running ? SPEED : 155) * (1 - .7 * slow);
    travel(ball, speed * elapsed, bar, onStep);
    effects = effects.filter(e => (e.age += dt) < .4);
    if (running) {
      remaining -= elapsed;
      const display = '0:' + digits(Math.ceil(remaining));
      if (time.textContent !== display) time.textContent = display;
      if (remaining <= 0) {
        drag = bar = aim = null;
        finish.hidden = false;
        retry.focus({ preventScroll: true });
      }
    }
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
  if (length < 7) return;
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
  canvas.blur();
  canvas.setPointerCapture(e.pointerId);
  aim = null;
  cue.textContent = touchCue;
  drag = { ...position(e), id: e.pointerId, until: performance.now() + 880 };
};
canvas.onpointermove = stroke;
canvas.onpointerup = e => {
  stroke(e);
  if (drag?.id === e.pointerId) drag = null;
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
  bar = null;
  keyboardAim();
  if (e.key === 'ArrowLeft') aim.angle -= Math.PI / 36;
  if (e.key === 'ArrowRight') aim.angle += Math.PI / 36;
  if (e.key === 'ArrowUp') aim.distance = Math.min(170, aim.distance + 8);
  if (e.key === 'ArrowDown') aim.distance = Math.max(38, aim.distance - 8);
  if (e.key === ' ') {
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

function paintCourt() {
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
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
}

function paintTarget() {
  const { x, y } = target;
  const t = quiet.matches ? 0 : clock;
  const pulse = Math.sin(t * 4.5);
  glow(x, y, 60 + 5 * pulse, '#ffc840');
  ring(x, y, STAR + pulse, gold, 2.5);
  for (let i = 0; i < 4; i++) {
    const a = t * .85 + i * Math.PI / 2;
    ring(x, y, 31 + 2 * pulse, gold, 2.6, a, a + .32);
  }
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2;
    const r = (i % 2 ? 8.6 : 17.5) + pulse * .6;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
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

function paintBall() {
  for (let i = 0; i < trail.length; i++) {
    const a = trail[i], b = trail[i + 1] ?? ball;
    const f = (i + 1) / trail.length;
    ctx.globalAlpha = f;
    segment(a.x, a.y, b.x, b.y, '#fa5bb0', 15 * f);
    if (f > .42) segment(a.x, a.y, b.x, b.y, '#ffbdcb', 9 * (f - .42));
  }
  ctx.globalAlpha = 1;
  const { x, y } = ball;
  glow(x, y, 27, '#ffa8ef');
  disk(x, y, R + 1.6, '#ffc9f1');
  disk(x, y, R, '#fff');
}

function draw() {
  paintCourt();
  paintTarget();
  const line = aim ? keyboardLine() : bar;
  paintGuide(line);
  if (line) paintBar(line);
  if (drag && !drag.used && !bar) ring(drag.x, drag.y, 6, mint, 2);
  for (const { x, y, color, size, age } of effects) {
    const f = Math.sqrt(age / .4);
    ctx.globalAlpha = 1 - f * f;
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
  paintBall();
}

fit();
reset();
new ResizeObserver(fit).observe(main);

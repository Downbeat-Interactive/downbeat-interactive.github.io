import { TAU } from './course.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
let w, h, scale, vertical, closeView, sea;
const ink = '#172e3b', white = '#fff8db', mint = '#8affcf';

export function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width*dpr);
  canvas.height = Math.round(height*dpr);
  vertical = matchMedia('(max-aspect-ratio: 1/1)').matches;
  // Work in 100 units per span. Turn the course, not the light or the UI.
  closeView = getComputedStyle(canvas).getPropertyValue('--close-view') === '1';
  const across = vertical ? width : height, along = vertical ? height : width;
  scale = dpr * (closeView
    ? Math.min(across/298, along/425)
    : Math.min(Math.min(width, height)/364, Math.max(width, height)/470));
  w = canvas.width/scale;
  h = canvas.height/scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  sea = shade(0, 0, w*.48, h, '#18aaae', '#087fa4', '#075283');
}

function shade(x, y, u, v, ...colors) {
  const g = ctx.createLinearGradient(x, y, u, v);
  colors.forEach((c, i) => g.addColorStop(i/(colors.length-1), c));
  return g;
}
function path(fill, stroke, width) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function dot(x, y, radius, ...style) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  path(...style);
}
function arc(x, y, r, from, to, width, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  path(null, color, width);
}
function line(x, y, u, v, width, color) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  path(null, color, width);
}
function poly(points, ...style) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  path(...style);
}
function at(x, y, angle, paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  paint();
  ctx.restore();
}
const wrap = (n, size) => ((n % size) + size) % size;
function water(time, dx, dy) {
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 76; i++) {
    const wave = Math.sin(i*31 + time*1.3);
    const x = wrap(123.67*i - dx*.65 + wave*5, w+60) - 30;
    const y = wrap(64.28*i - dy*.65, h+60) - 30;
    const size = 4 + i%12;
    line(x, y, x+size, y, 1.8, i%3 ? '#93efff34' : '#00345f2b');
    if (i%4 === 1) line(x-4, y+4, x+size*.35, y+4, 1.4, '#b9f3ff33');
    if (!(i%7)) dot(x-7, y, 1.4+wave*.6, '#defdff8c');
  }
}

function stone(rock, x, y, active, near, time) {
  const r = rock.r * 100;
  const pulse = 2*Math.sin(time*2+rock.id);
  const gold = rock.gold;
  // Waterline and a low, stone-coloured bevel under the walkable circle.
  dot(x+2, y+10, r+4, '#00234065');
  arc(x, y+5, r+8+pulse, .36, 2.63, 1.8, '#c1ffff9e');
  arc(x, y+3, r+7-pulse, 3.36, 4.65, 1.6, '#b0fff980');
  if (active) {
    dot(x, y, r+8, mint);
    dot(x, y, r+4, ink);
  }
  dot(x, y+5, r+.6, gold ? '#ac6221' : '#a77347', '#143443b5', 2);
  dot(x, y+2, r, gold ? '#ffad2d' : '#d4a975');
  const face = gold ? ['#ffec8b', '#ffb127'] : ['#fff5d3', '#e7c693'];
  dot(x, y, r, shade(x-r, y-r, x+r*.4, y+r, ...face));
  arc(x, y, r-1.6, 3.06, 5.84, 2.3, '#fffbe3dc');
  for (let k = 1; k <= 12; k++) {
    const t = rock.id*4 + k*2.4;
    const d = r*(.47 + k*.033);
    dot(x + Math.cos(t)*d, y + Math.sin(t)*d, .6 + k%3*.34, '#865a3026');
  }
  if (gold) at(x, y, vertical ? -Math.PI/2 : 0, () => {
    for (const p of [-6,2]) {
      line(p-2, -6, p+4, 0, 3, '#814413');
      line(p+4, 0, p-2, 6, 3, '#814413');
    }
  });
  if (!rock.next.length) {
    line(x-7, y-20, x-7, y+17, 3.5, ink);
    poly([[x-6,y-20],[x+17,y-13],[x-6,y-5]], '#ff5636', ink, 1.8);
    line(x-14, y+17, x+2, y+17, 3.5, ink);
  }
  if (near) dot(x, y, r, null, active ? white : '#fff5bc', 2.5);
}

function forecast(run, sample, x, y, angle, turn) {
  ctx.setLineDash([2, 7]);
  arc(x, y, 100, 0, TAU, 2.2, '#ffffffa6');
  ctx.setLineDash([]);
  for (const b of run.pivot.next) {
    const target = Math.atan2(b.y-sample.y, b.x-sample.x) + turn;
    const d = Math.hypot(b.x-sample.x, b.y-sample.y);
    // Intersection of the visible sweep and the landing disc.
    const span = Math.acos(Math.min(1, (1 + d*d - b.r*b.r)/(2*d)));
    if (!span) continue;
    // Leave the shortcut chevrons and finish flag legible.
    const gap = b.gold ? .11 : b.next.length ? 0 : .24;
    for (const side of [-1, 1]) {
      const a = target + (side < 0 ? -span : gap);
      const z = target + (side < 0 ? -gap : span);
      if (a >= z) continue;
      arc(x, y, 100, a, z, 5, '#61401677');
      arc(x, y, 100, a, z, 2.3, sample.hit === b ? mint : '#fff9d8');
    }
  }
  for (let i=1; i<=9; i++) {
    arc(x, y, 100, angle-.09-i*.061, angle-.09-(i-1)*.061, 6-i*.5,
      'rgba(255,247,210,' + (1-i/10) + ')');
  }
  at(x, y, angle + .235, () => {
    poly([[95,-3],[100,6],[105,-3]], white, '#153549bd', 1.2);
  });
}

function compass(x, y, angle, side, hot) {
  // The bend changes handedness at every pivot, keeping both legs continuous.
  const elbow = 35*side;
  at(x, y, angle, () => {
    line(1, 4, 50, elbow+4, 12, '#01304b44');
    line(50, elbow+4, 100, 4, 12, '#01304b44');
    line(50, elbow, 50, 55*side, 12, ink);
    line(50, elbow, 50, 55*side, 7, '#e3a44b');
    for (let i=45; i<57; i+=4) line(47, i*side, 53, i*side, 1, '#744c20');
    for (const end of [0,100]) {
      const a = Math.atan2(elbow, 50-end);
      at(end, 0, a, () => {
        poly([[0,0],[22,-6],[63,-7],[63,7],[22,6]],
          shade(0,-7,0,7,'#ffef98','#edb447','#a95d22'), ink, 2.5);
        line(22, -3, 57, -3, 2.3, '#ffe9a0');
        line(14, 0, 22, 0, 4, ink);
      });
    }
    dot(50, elbow, 13, '#f1b347', ink, 2.8);
    dot(50, elbow, 8.5, '#ffe497', '#ae6b29', 1.5);
    line(46, elbow, 54, elbow, 2.4, '#75401c');
    dot(0, 0, 13, '#f4ba58', ink, 3);
    dot(0, 0, 7.6, ink);
    dot(0, 0, 3, '#ffe699');
    dot(100, 0, hot ? 13 : 11.5, '#ff4837', hot ? ink : '#132939', 3.7);
    dot(100, 0, hot ? 12 : 10.5, '#ff4837', white, 2.7);
    dot(100, 0, 3.2, '#fff9ed');
  });
}

function splash(x, y, time) {
  const f = Math.min(1, time * 1.9);
  if (!quiet.matches && f < 1) {
    dot(x, y, 17+f*41, null, '#d6ffff', 4*(1-f));
    for (let j = 0; j < 12; j++) {
      const d = (25+4*(j%4))*f + 11;
      dot(x + Math.cos(j*2.4)*d, y + Math.sin(j*2.4)*d - Math.sin(f*Math.PI)*15,
        4*(1-f), white);
    }
  }
  dot(x, y, 16, '#bf372a', white, 2);
  line(x-6,y-6,x+6,y+6,3.5,white);
  line(x-6,y+6,x+6,y-6,3.5,white);
}

export function draw(run, sample, time, fallTime) {
  const { pivot, previous, age, mode } = run;
  const ease = previous && !quiet.matches ? Math.max(0,1-age/.34)**3 : 0;
  const cx = pivot.x + (previous ? previous.x-pivot.x : 0)*ease;
  let cy = pivot.y + (previous ? previous.y-pivot.y : 0)*ease;
  if (closeView) {
    const half = (vertical ? w : h)/200;
    const frame = (centre, b) => {
      const room = half - b.r - .11;
      return Math.max(b.y-room, Math.min(b.y+room, centre));
    };
    // Look a little into bends, leaving room for a complete swing.
    const look = a => {
      let centre = a.y;
      for (const b of a.next) for (const c of b.next) centre = frame(centre, c);
      return Math.max(a.y-.30, Math.min(a.y+.30, centre));
    };
    cy = look(pivot);
    if (ease) cy += (look(previous)-cy)*ease;
    // Keep both choices and their lit rims inside the frame even mid-pan.
    for (const b of pivot.next) cy = frame(cy, b);
  }
  const turn = vertical ? -Math.PI/2 : 0;
  const sx = a => vertical ? w/2 + 100*(a.y-cy) : 145 + 100*(a.x-cx);
  const sy = a => vertical ? h-145 - 100*(a.x-cx) : h/2 + 100*(a.y-cy);
  const x = sx(sample), y = sy(sample), angle = sample.heading + turn;
  const now = quiet.matches ? 0 : time;
  water(now, 100*(vertical?cy:cx), 100*(vertical?-cx:cy));
  for (const rock of pivot.ahead) {
    const u = sx(rock), v = sy(rock);
    if (u < -60 || u > w+60 || v < -60 || v > h+60) continue;
    const near = pivot.next.includes(rock);
    if (closeView && !near) {
      // Let distant stones emerge whole from the water at the edge.
      const edge = Math.min(u, w-u, v, h-v) - 100*rock.r;
      if (edge <= 2) continue;
      ctx.globalAlpha = Math.min(1, (edge-2)/3);
    }
    stone(rock, u, v, mode === 'swing' && sample.hit === rock, near, now);
    ctx.globalAlpha = 1;
  }
  if (previous && mode === 'clear') stone(previous, sx(previous), sy(previous), false, false, now);
  stone(pivot, sx(pivot), sy(pivot), false, false, now);
  if (previous && age+fallTime < .44 && !quiet.matches) {
    const f = (age+fallTime) / .44;
    dot(sx(pivot), sy(pivot), pivot.r*100+22*f, null, '#fff1bf', 4*(1-f));
    if (mode !== 'clear') dot(sx(previous), sy(previous), previous.r*100+20*f, null, '#9eefff', 3*(1-f));
  }
  if (mode === 'swing') {
    // Reveal the new orbit as the pin seats and the camera catches up.
    if (closeView) {
      const edge = Math.min(x, w-x, y, h-y);
      ctx.globalAlpha = Math.min(1, Math.max(0, (edge-106)/12));
    }
    forecast(run, sample, x, y, angle, turn);
    ctx.globalAlpha = 1;
  }
  compass(x, y, angle, run.hops % 2 ? 1 : -1, !!sample.hit && mode === 'swing');
  if (mode === 'miss') splash(sx(sample.tip), sy(sample.tip), fallTime);
}

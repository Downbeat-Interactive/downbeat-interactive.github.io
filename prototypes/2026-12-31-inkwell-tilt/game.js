import { trays, pour, step, STEP, FULL } from './fluid.js';
import { glaze, draw } from './paint.js';

const canvas = document.querySelector('canvas');
const reset = document.querySelector('#reset');
const advance = document.querySelector('#advance');
const keys = document.querySelector('.keys');
const arrows = [...keys.querySelectorAll('button')];
const cue = document.querySelector('#cue');
const goal = document.querySelector('#goal');
const number = document.querySelector('#number');
const directions = { left: [-1,0], up: [0,-1], down: [0,1], right: [1,0] };
const letters = { a: 'left', w: 'up', s: 'down', d: 'right' };
const names = ['Blue', 'Coral'];
let tray, current, frame, last, spare, settled;

function status() {
  const filled = tray.wells.findIndex(w => w.fill === FULL);
  const bounced = tray.wells.findIndex(w => w.bounce > .08);
  const final = current === trays.length - 1;
  const text = tray.done ? (final ? 'All trays complete' : 'Both wells full')
    : bounced >= 0 ? names[1-bounced] + ' bounced off'
    : filled >= 0 ? names[filled] + ' well full' : 'Fill both wells';
  if (text !== goal.textContent) goal.textContent = text;
  if (tray.done && advance.hidden) {
    cue.hidden = keys.hidden = true;
    advance.hidden = false;
    advance.textContent = final ? 'Play again' : 'Next tray';
    canvas.style.transform = '';
  }
  const label = tray.wells.map((w,i) => names[i] + ' well ' +
    (w.fill === FULL ? 'full' : w.fill ? 'part full' : 'empty')).join('. ');
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
}

function load(index) {
  cancelAnimationFrame(frame);
  current = index;
  tray = pour(index);
  number.textContent = 'Tray ' + (index+1) + ' / ' + trays.length;
  canvas.style.transform = '';
  advance.hidden = true;
  cue.hidden = keys.hidden = false;
  for (const b of arrows) b.setAttribute('aria-pressed', false);
  spare = settled = 0;
  glaze(tray.ribs);
  draw(tray);
  status();
}

// A short settle lets the last splash drain while Next is already available.
function animate(now) {
  spare += Math.min(.08, Math.max(0, now - last) / 1000);
  last = now;
  while (spare >= STEP) {
    step(tray);
    if (tray.done) settled += STEP;
    spare -= STEP;
  }
  status();
  draw(tray);
  if (settled < .8) frame = requestAnimationFrame(animate);
}

function tilt(dir) {
  if (tray.done) return;
  if (document.activeElement === reset) reset.blur();
  if (!(tray.dx || tray.dy)) {
    last = performance.now();
    frame = requestAnimationFrame(animate);
  }
  [tray.dx, tray.dy] = directions[dir];
  for (const w of tray.wells) w.repelled = false;
  for (const b of arrows) b.setAttribute('aria-pressed', b.dataset.dir === dir);
  canvas.style.transform = 'rotateX(' + (tray.dy*3) + 'deg) rotateY(' + (-tray.dx*3) + 'deg)';
}

for (const b of arrows) {
  const dir = b.dataset.dir;
  const [dx,dy] = directions[dir];
  const rotation = Math.atan2(dy, dx) * 180 / Math.PI;
  b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path transform="rotate(' + rotation + ' 12 12)" d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  b.addEventListener('click', () => tilt(dir));
}
reset.addEventListener('click', () => load(current));
advance.addEventListener('click', () => load((current + 1) % trays.length));
document.addEventListener('visibilitychange', () => { last = performance.now(); });
window.addEventListener('keydown', event => {
  if (event.metaKey || event.altKey || event.ctrlKey) return;
  const key = event.key.toLowerCase();
  const dir = key.startsWith('arrow') ? key.slice(5) : letters[key];
  if (directions[dir]) {
    event.preventDefault();
    if (!event.repeat) tilt(dir);
  } else if (key === 'r' && !event.repeat) load(current);
  else if (tray.done && (key === 'enter' || key === ' ') && event.target !== reset) {
    event.preventDefault();
    if (!event.repeat) advance.click();
  }
});
load(0);

import { start, pose, plant, LENGTH } from './course.js';
import { draw, resize } from './paint.js';

const bay = document.querySelector('#bay');
const metres = document.querySelector('#metres');
const cue = document.querySelector('#cue');
const result = document.querySelector('#result');
const outcome = document.querySelector('#outcome');
const details = document.querySelector('#details');
document.querySelector('#limit').textContent = '/ ' + LENGTH + ' m';

let run = start(), shown, last = performance.now(), water = 0, splash = 0;
let held = false;

function render() {
  shown = pose(run);
  const label = run.mode !== 'swing' ? outcome.textContent + ' Retry'
    : !shown.hit ? 'Over water' : shown.hit.gold ? 'Plant on shortcut' : 'Plant on stone';
  if (bay.getAttribute('aria-label') !== label) bay.setAttribute('aria-label', label);
  draw(run, shown, water, splash);
}

function press() {
  if (document.hidden) return;
  run = run.mode === 'swing' ? plant(run, shown) : start();
  splash = 0;
  last = performance.now();
  metres.textContent = run.pivot.metres;
  result.hidden = run.mode === 'swing';
  if (result.hidden) {
    cue.textContent = run.hops < 2 ? 'when the red tip is over a stone' : 'to plant · Gold skips a hop';
  } else {
    outcome.textContent = run.mode === 'clear' ? 'Across!' : 'Splash!';
    details.textContent = run.hops === 0 ? 'Wait for a lit stone'
      : run.pivot.metres + ' m in ' + run.hops + (run.hops === 1 ? ' hop' : ' hops');
    cue.textContent = 'to try again';
  }
  render();
}

function key(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.code !== 'Space' && !(event.key === 'Enter' && event.target === bay)) return;
  event.preventDefault();
  if (!event.repeat && !held) {
    held = true;
    press();
  }
}
window.addEventListener('keydown', key);
window.addEventListener('keyup', event => { if (event.code === 'Space' || event.key === 'Enter') held = false; });
window.addEventListener('blur', () => { held = false; });
window.addEventListener('pointerdown', event => {
  if (event.isPrimary && event.button === 0) press();
});
// Keyboard and assistive activations have no preceding pointer press.
bay.addEventListener('click', event => { if (event.detail === 0 && !held) press(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });
function fit() {
  resize();
  render();
}
new ResizeObserver(fit).observe(bay);
fit();
function animate(now) {
  if (!document.hidden) {
    const dt = Math.min(.06, Math.max(0, now - last) / 1000);
    water += dt;
    if (run.mode === 'miss') splash += dt;
    else run.age += dt;
    last = now;
    render();
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

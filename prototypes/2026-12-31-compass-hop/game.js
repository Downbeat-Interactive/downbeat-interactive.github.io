import { start, pose, plant, courses } from './course.js';
import { draw, resize } from './paint.js';
import { play, toggleSound } from './sound.js';

const bay = document.querySelector('#bay');
const metres = document.querySelector('#metres');
const cue = document.querySelector('#cue');
const result = document.querySelector('#result');
const outcome = document.querySelector('#outcome');
const details = document.querySelector('#details');
const record = document.querySelector('#record');
const landing = document.querySelector('#landing');
const nav = document.querySelector('nav');
const route = document.querySelector('#route');
const chart = document.querySelector('#map');
const regions = chart.querySelectorAll('section');
let selected = 0;

let run = start(), shown, last = performance.now(), water = 0, splash = 0;
let held = false;

// Save just the shortest clear of each crossing, in hops.
const keyFor = course => 'compass-hop:best:' + course.name;
const best = courses.map((course, i) => {
  const region = Math.floor(i/3);
  course.region = region;
  const option = document.createElement('button');
  const number = document.createElement('b');
  number.textContent = i+1;
  option.append(number, course.name);
  option.setAttribute('aria-keyshortcuts', i+1);
  option.addEventListener('click', () => choose(i));
  regions[region].append(option);
  let hops;
  try { hops = Number(localStorage.getItem(keyFor(course))); } catch { /* private browsing */ }
  if (Number.isInteger(hops) && hops >= course.first.minimum && hops <= course.end.id) {
    option.classList.add('cleared');
    return hops;
  }
  return Infinity;
});

const choices = chart.querySelectorAll('section button');
route.addEventListener('click', () => {
  play('select');
  chart.showModal();
  choices[selected].focus();
});
document.querySelector('#close').addEventListener('click', () => chart.close());
document.querySelector('#prev').addEventListener('click', () => step(-1));
document.querySelector('#next').addEventListener('click', () => step(1));
function step(by) {
  choose((selected + by + courses.length) % courses.length);
}

function render() {
  shown = pose(run);
  const label = run.mode !== 'swing' ? outcome.textContent + ' Retry'
    : !shown.hit ? ['Over water', 'Over lava', 'Above clouds'][run.course.region]
    : shown.hit.gold ? 'Plant on shortcut' : 'Plant on stone';
  if (bay.getAttribute('aria-label') !== label) bay.setAttribute('aria-label', label);
  if (run.contact?.perfect && run.age >= Math.min(.68, run.period*.21) && landing.classList.contains('perfect')) {
    landing.classList.remove('perfect');
    landing.textContent = run.course.name;
  }
  draw(run, shown, water, splash);
}

function choose(index, sound = 'select') {
  if (nav.hidden || !courses[index]) return;
  if (chart.open) chart.close();
  play(sound);
  selected = index;
  run = start(courses[index]);
  last = performance.now();
  splash = 0;
  document.querySelector('#limit').textContent = '/ ' + run.course.length + ' m';
  route.querySelector('span').textContent = (index+1) + '. ' + run.course.name;
  route.setAttribute('aria-label', 'Map · ' + run.course.name);
  choices.forEach((b, i) => b.setAttribute('aria-pressed', i === index));
  metres.textContent = 0;
  result.hidden = true;
  cue.textContent = 'when the red tip is over a stone';
  render();
}

function press() {
  if (document.hidden) return;
  const index = selected;
  if (run.mode !== 'swing') return choose(index, 'retry');
  run = plant(run, shown);
  if (shown.hit) {
    run.contact.edge = Math.abs(run.contact.error) > .8*shown.arcFor(shown.hit).span;
  }
  splash = 0;
  last = performance.now();
  metres.textContent = run.pivot.metres;
  result.hidden = nav.hidden = run.mode === 'swing';
  landing.hidden = !nav.hidden;
  if (result.hidden) {
    play(run.contact.perfect ? 'perfect' : run.contact.edge ? 'edge' : 'plant');
    landing.classList.toggle('perfect', run.contact.perfect);
    landing.textContent = run.contact.perfect ? '✦ Perfect!' : run.course.name;
    cue.textContent = 'to plant · ' + run.course.hint;
  } else {
    const clear = run.mode === 'clear';
    play(clear ? 'clear' : (run.near ? 'rim' : 'miss') + run.course.region);
    outcome.textContent = clear ? 'Across!' : run.near ? run.reason :
      ['Splash!', 'Sizzle!', 'Whoosh!'][run.course.region];
    details.textContent = run.hops ? run.hops + (run.hops === 1 ? ' hop' : ' hops') +
      ' · ' + run.perfects + ' perfect' : run.near ? 'Aim for the gold mark' : 'Wait for a lit stone';
    record.hidden = !clear;
    if (clear) {
      if (run.hops < best[index]) {
        choices[index].classList.add('cleared');
        best[index] = run.hops;
        try { localStorage.setItem(keyFor(run.course), run.hops); } catch { /* session only */ }
      }
      const minimum = run.course.first.minimum;
      record.textContent = run.hops === minimum
        ? (run.perfects === run.hops ? '✦ Flawless crossing' : '✦ Shortest route')
        : 'Best ' + best[index] + ' · Aim for ' + minimum;
    }
    cue.textContent = 'to try again';
  }
  render();
}

function key(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key.toLowerCase() === 'm' && !event.repeat) {
    toggleSound();
    return;
  }
  if (chart.open) {
    if (/^[1-9]$/.test(event.key)) choose(Number(event.key)-1);
    return;
  }
  if (!nav.hidden && !event.repeat) {
    if (/^[1-9]$/.test(event.key)) {
      event.preventDefault();
      choose(Number(event.key)-1);
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
  }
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
  if (!chart.open && event.isPrimary && event.button === 0 && !event.target.closest('nav, #sound')) press();
});
// Keyboard and assistive activations have no preceding pointer press.
bay.addEventListener('click', event => { if (event.detail === 0 && !held) press(); });
document.addEventListener('visibilitychange', () => { last = performance.now(); });
function fit() {
  resize();
  render();
}
resize();
choose(0, null);
new ResizeObserver(fit).observe(bay);
function animate(now) {
  if (!document.hidden) {
    const dt = Math.min(.06, Math.max(0, now - last) / 1000);
    if (chart.open) {
      last = now;
      requestAnimationFrame(animate);
      return;
    }
    water += dt;
    if (run.mode === 'miss') splash += dt;
    else run.age += dt;
    last = now;
    render();
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

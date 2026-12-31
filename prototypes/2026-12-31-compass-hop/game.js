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
const route = document.querySelector('#route');
const chart = document.querySelector('#map');
const regions = chart.querySelectorAll('section');
let selected = 0;

let run = start(), shown, last = performance.now(), water = 0, splash = 0;
let held = false;
let streak = 0, longest = 0;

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
function resumePlay() {
  chart.close();
  bay.focus({ preventScroll: true });
}
document.querySelector('#close').addEventListener('click', resumePlay);
chart.addEventListener('cancel', resumePlay);
// A pointer toggle should leave Space ready to play. Keep keyboard focus for Tab users.
document.querySelector('#sound').addEventListener('click', event => {
  if (event.detail) bay.focus({ preventScroll: true });
});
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
  landing.hidden = run.mode !== 'swing' || !run.contact?.perfect ||
    run.age >= Math.min(.68, run.period*.21);
  if (dpi) draw(run, shown, water, splash, streak);
}

function choose(index, sound = 'select') {
  if (!courses[index]) return;
  if (chart.open) chart.close();
  if (sound) bay.focus({ preventScroll: true });
  play(sound);
  selected = index;
  run = start(courses[index]);
  streak = longest = 0;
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
  streak = run.mode !== 'miss' && run.contact.perfect ? streak + 1 : 0;
  longest = Math.max(longest, streak);
  if (run.mode !== 'miss') {
    run.contact.edge = !shown.hit || Math.abs(run.contact.error) > .8*shown.arcFor(shown.hit).span;
  }
  splash = 0;
  last = performance.now();
  metres.textContent = run.pivot.metres;
  result.hidden = run.mode === 'swing';
  if (result.hidden) {
    if (streak) landing.textContent = streak === 1 ? '✦ Perfect!' : '✦ Perfect ×' + streak;
    play(streak ? 'perfect' : run.contact.edge ? 'edge' : 'plant', streak);
    cue.textContent = 'to plant · ' + run.course.hint;
  } else {
    const clear = run.mode === 'clear';
    play(clear ? 'clear' : (run.near ? 'rim' : 'miss') + run.course.region);
    outcome.textContent = clear ? 'Across!' : run.near ? run.reason :
      ['Splash!', 'Sizzle!', 'Whoosh!'][run.course.region];
    details.textContent = run.hops ? run.hops + (run.hops === 1 ? ' hop' : ' hops') +
      ' · ' + run.perfects + ' perfect' : run.near ? 'Aim for the gold mark' : 'Wait for a lit stone';
    if (longest >= 2) details.textContent += '\nBest streak ×' + longest;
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
  if (event.repeat && (event.code === 'Space' || event.key === 'Enter')) {
    event.preventDefault();
    return;
  }
  if (chart.open) {
    if (!event.repeat && /^[1-9]$/.test(event.key)) choose(Number(event.key)-1);
    return;
  }
  if (!event.repeat) {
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
  // Focused controls own Space and Enter, including keyboard clicks.
  if (event.target.closest?.('nav, #sound')) return;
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
// Only a press starting inside the playfield may plant or retry.
bay.addEventListener('pointerdown', event => {
  if (!chart.open && event.isPrimary && event.button === 0) press();
});
// Keyboard and assistive activations have no preceding pointer press.
bay.addEventListener('click', event => { if (!event.pointerType && event.detail === 0 && !held && !chart.open) press(); });
// Re-measure after the browser restores its viewport. A backing store can
// be lost while hidden even if the CSS box and DPR have not changed.
let dpi, pending;
function fit() {
  if (document.hidden) return;
  const viewport = window.visualViewport;
  const height = viewport?.scale === 1 && viewport.height ? viewport.height : innerHeight;
  if (height > 0) document.documentElement.style.setProperty('--visible-height', height + 'px');
  if (!resize()) {
    dpi = 0;
    return;
  }
  dpi = devicePixelRatio;
  if (shown) render();
}
function scheduleFit() {
  cancelAnimationFrame(pending);
  pending = requestAnimationFrame(fit);
}
function restore() {
  held = false;
  last = performance.now();
  if (!document.hidden) {
    fit();
    scheduleFit();
  }
}
window.addEventListener('pageshow', restore);
window.addEventListener('focus', restore);
document.addEventListener('visibilitychange', restore);
window.addEventListener('resize', scheduleFit);
window.addEventListener('orientationchange', scheduleFit);
window.visualViewport?.addEventListener('resize', scheduleFit);
bay.querySelector('canvas').addEventListener('contextrestored', restore);
new ResizeObserver(scheduleFit).observe(bay);
fit();
choose(0, null);
function animate(now) {
  if (!document.hidden) {
    if (dpi !== devicePixelRatio) fit();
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

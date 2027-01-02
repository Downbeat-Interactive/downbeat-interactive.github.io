import { newEndless, advanceEndless, endlessBest, recordEndless } from './endless.js';
import { buildMap } from './map.js';
import { start, pose, plant, courses, locationIndex } from './course.js';
import { draw, resize, departure, drawMenu, menuDuration } from './paint.js';
import { quiet, settings } from './options.js';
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
const menu = document.querySelector('#start');
const win = document.querySelector('#win');
const resume = document.querySelector('#close');
const speaker = document.querySelector('#sound');
const canvas = bay.querySelector('canvas');
let menuTime = 0;
let landingTime = -Infinity;
let selected = 0;

let run = start(), shown, last = performance.now(), water = 0, splash = 0;
let held = false;
let streak = 0, longest = 0;

// Keep existing shortest-clear saves. Perfect records count completed attempts,
// including misses. No stored value means unknown, distinct from a real zero.
const keyFor = course => 'compass-hop:best:' + course.name;
const starsKey = course => 'compass-hop:stars:' + course.name;
const perfectKey = course => 'compass-hop:perfect:' + course.name;
const sky = ['Over water', 'Over lava', 'Above clouds', 'Over ice', 'Above the ruins', 'In the storm', 'Over the gears'];
const miss = ['Splash!', 'Sizzle!', 'Whoosh!', 'Crack!', 'Tumble!', 'Zap!', 'Clank!'];
// A streak can start anywhere. Bound it by the most progress a connected
// chain of this many perfect landings can cover on the actual course.
function streakLimit(first, perfects) {
  const pads = [first, ...first.ahead];
  let best = new Map(pads.map(a => [a, 0]));
  for (let i = 0; i < perfects; i++) {
    best = new Map(pads.map(a => [a, Math.max(0, ...a.next.map(b =>
      a.remaining - b.remaining + best.get(b)))]));
  }
  return Math.max(...best.values());
}

// course.js owns the snapshots. Never award a shorter route's results here.
function earlierResult(course) {
  try {
    const raw = JSON.parse(localStorage.getItem('compass-hop:short:' + course.name));
    if (!raw) return;
    const { hops, stars, perfect } = raw;
    if (hops != null && !(Number.isInteger(hops) && hops > 0 && hops < course.first.minimum)) return;
    const parts = [hops ? hops + ' hops' : 'Unfinished'];
    if (hops && /^[0-3]$/.test(stars)) parts.push(stars + '/3 stars');
    let pair;
    try { pair = JSON.parse(perfect); } catch { /* A clear may have no pair. */ }
    let text = parts.join(' · ');
    if (Number.isInteger(pair?.perfects) && pair.perfects >= 0 && pair.perfects < course.first.minimum &&
        Number.isInteger(pair.streak) && pair.streak >= 0 && pair.streak < course.first.minimum) {
      text += '\n' + pair.perfects + (pair.perfects === 1 ? ' perfect' : ' perfects') + ' · ×' + pair.streak + ' streak';
    } else if (!hops) return;
    return { hops, perfect, text };
  } catch { /* Storage optional. */ }
}
const earlier = courses.map(earlierResult);
const records = courses.map((course, i) => {
  const record = { hops: Infinity, stars: 0, perfects: null, streak: null };
  try {
    const hops = Number(localStorage.getItem(keyFor(course)));
    if (Number.isInteger(hops) && hops >= course.first.minimum && hops <= course.first.remaining) {
      record.hops = hops;
      // Older shortest clears establish only the first star.
      if (hops === course.first.minimum) {
        const stars = Number(localStorage.getItem(starsKey(course)));
        record.stars = stars === 2 || stars === 3 ? stars : 1;
      }
    }
    const raw = localStorage.getItem(perfectKey(course));
    if (raw === earlier[i]?.perfect) return record;
    const saved = JSON.parse(raw);
    if (Number.isInteger(saved?.perfects) && Number.isInteger(saved.streak) &&
        saved.streak >= 0 && saved.perfects >= 0 && saved.perfects <= course.first.remaining &&
        saved.streak <= (saved.version === 2 ? streakLimit(course.first, saved.perfects) : saved.perfects)) {
      record.perfects = saved.perfects;
      record.streak = saved.streak;
    }
  } catch { /* storage optional */ }
  return record;
});

function finish(clear) {
  const best = records[selected];
  if (clear && run.hops < best.hops) {
    best.hops = run.hops;
    try { localStorage.setItem(keyFor(run.course), best.hops); } catch { /* session only */ }
  }
  if (clear && run.stars > best.stars) {
    best.stars = run.stars;
    try { localStorage.setItem(starsKey(run.course), best.stars); } catch { /* session only */ }
  }
  if (best.perfects === null || run.perfects > best.perfects || longest > best.streak) {
    best.perfects = Math.max(run.perfects, best.perfects ?? 0);
    best.streak = Math.max(longest, best.streak ?? 0);
    const { perfects, streak } = best;
    try {
      // Distinguish an identical repeat of a shorter route's archived pair.
      const route = earlier[selected] ? run.course.first.minimum : undefined;
      localStorage.setItem(perfectKey(run.course), JSON.stringify({ version: 2, perfects, streak, route }));
    } catch { /* session only */ }
  }
  return best;
}

const showNodes = buildMap(courses, records, choose);
const locationKey = 'compass-hop:location';
try {
  selected = locationIndex(localStorage.getItem(locationKey));
} catch { /* storage optional */ }

const historyDialog = document.querySelector('#earlier');
const past = chart.querySelector('#past');
if (past && historyDialog && earlier.some(Boolean)) {
  const list = historyDialog.querySelector('select');
  const show = () => { historyDialog.querySelector('output').textContent = earlier[list.value].text; };
  earlier.forEach((item, i) => {
    if (item) list.add(new Option(courses[i].name, i));
  });
  const clears = earlier.filter(item => item?.hops).length;
  past.disabled = false;
  past.querySelector('small').textContent = clears ? clears + ' prior ›' : 'History ›';
  past.addEventListener('click', () => {
    if (earlier[selected]) list.value = selected;
    show();
    historyDialog.showModal();
  });
  list.addEventListener('change', show);
}

function title() {
  chart.close();
  const scene = menu.querySelector('.scene');
  scene.prepend(canvas);
  scene.append(speaker);
  menu.showModal();
  fit();
}
function leaveTitle() {
  if (menu.open) {
    menu.close();
    bay.prepend(canvas);
    fit();
  }
  win.close();
  document.querySelector('#hint').append(speaker);
}
function openMap(canResume) {
  leaveTitle();
  resume.hidden = !canResume;
  play('select');
  chart.showModal();
  showNodes(selected);
}
function resumePlay() {
  chart.close();
  last = performance.now();
  bay.focus({ preventScroll:true });
}
document.querySelector('#endless').addEventListener('click', () => beginEndless());
document.querySelector('#leave').addEventListener('click', title);
document.querySelector('#play').addEventListener('click', () => openMap(false));
document.querySelector('#menu').addEventListener('click', title);
// A winning press can release over a newly visible button. Require a
// separate gesture, even when the winning key or finger was held down.
const heading = win.querySelector('#success');
const winNext = win.querySelector('#continue');
const retry = win.querySelector('#retry');
const starInfo = win.querySelector('#starInfo');
const breakdown = win.querySelector('#breakdown');
function showRules(open) {
  // A cached summary may have the rules inline and no disclosure button.
  if (!starInfo || !breakdown) return;
  starInfo.hidden = false;
  starInfo.setAttribute('aria-expanded', String(open));
  breakdown.dataset.view = open ? 'rules' : 'score';
}
let releasing, readyAt, winPress;
function armSummary() {
  releasing = null;
  readyAt = performance.now() + 220;
  winPress = null;
}
function release(event) {
  if (releasing != null && (event.pointerId ?? event.key) === releasing) armSummary();
}
window.addEventListener('pointerup', release, true);
window.addEventListener('pointercancel', release, true);
window.addEventListener('keyup', release, true);
window.addEventListener('blur', () => { if (win.open) armSummary(); });

function ready() {
  return win.open && releasing == null && performance.now() >= readyAt;
}
function inside(event, button) {
  const box = button.getBoundingClientRect();
  return event.clientX >= box.left && event.clientX < box.right &&
    event.clientY >= box.top && event.clientY < box.bottom;
}
win.addEventListener('pointerdown', event => {
  const button = event.target.closest('button');
  winPress = null;
  if (!ready() || !event.isPrimary || event.button !== 0 || !button || !inside(event, button)) return;
  winPress = { button, id:event.pointerId };
});
win.addEventListener('pointercancel', () => { winPress = null; });
win.addEventListener('pointerup', event => {
  if (winPress?.id === event.pointerId) winPress.released = inside(event, winPress.button);
});
function activate(button) {
  if (button === starInfo) showRules(breakdown.dataset.view !== 'rules');
  else if (button === winNext) choose(selected + 1);
  else if (button === retry) choose(selected, 'retry');
  else if (button.id === 'toMap') openMap(false);
}
win.addEventListener('click', event => {
  const button = event.target.closest('button');
  const press = winPress;
  winPress = null;
  if (!event.isTrusted || !ready() || !button || !button.getClientRects().length) return;
  if (event.detail || event.pointerType) {
    if (!press?.released || button !== press.button || !inside(event, button)) return;
  } else if (button !== document.activeElement) return;
  activate(button);
});
win.addEventListener('keydown', event => {
  if (event.key !== 'Enter' && event.code !== 'Space') return;
  if (!ready() || event.repeat) return event.preventDefault();
  if (event.target === heading) {
    event.preventDefault();
    activate(win.querySelector('.action'));
  }
});
route.addEventListener('click', () => openMap(true));
resume.addEventListener('click', resumePlay);
menu.addEventListener('cancel', event => event.preventDefault());
chart.addEventListener('cancel', event => {
  event.preventDefault();
  if (resume.hidden) title();
  else resumePlay();
});
win.addEventListener('cancel', event => {
  event.preventDefault();
  if (breakdown?.dataset.view === 'rules') showRules(false);
  else openMap(false);
});
speaker.addEventListener('click', event => {
  if (event.detail) (menu.open ? document.querySelector('#play') : bay).focus({ preventScroll:true });
});
document.querySelector('#prev').addEventListener('click', () => step(-1));
document.querySelector('#next').addEventListener('click', () => step(1));
function step(by) {
  choose((selected + by + courses.length) % courses.length);
}

function render() {
  shown = pose(run);
  const label = run.mode !== 'swing' ? outcome.textContent + ' Retry'
    : !shown.hit ? sky[run.course.region]
    : shown.hit.fly ? 'Plant on passing gold'
    : shown.hit.tempo ? (shown.hit.tempo < 2 ? 'Plant to speed up' : 'Plant to ease the swing')
    : shown.hit.crumble ? 'Plant on crumbling gold' : shown.hit.gear ? 'Plant to shift the gears'
    : shown.hit.reach < 1 ? 'Plant for a short stride' : shown.hit.reach ? 'Plant on spring' : shown.hit.key ? 'Plant on switch'
    : shown.hit.rush ? 'Plant on chain' : shown.hit.gold ? 'Plant on shortcut'
    : shown.hit.slide || shown.hit.slideX ? 'Plant on sliding ice' : 'Plant on stone';
  const spin = shown.hit && shown.turnFor(shown.hit);
  const action = spin && run.mode === 'swing' && (shown.hit.split || spin !== run.pivot.turn)
    ? label + (spin === run.pivot.turn ? ', keep ' : ', reverse ') + (spin < 0 ? 'anticlockwise' : 'clockwise') : label;
  if (bay.getAttribute('aria-label') !== action) bay.setAttribute('aria-label', action);
  landing.hidden = run.mode !== 'swing' || !run.contact?.perfect ||
    run.age >= Math.min(.68, run.period*.21);
  if (dpi) draw(run, shown, water, splash, streak);
}

const main = document.querySelector('main');
const limit = document.querySelector('#limit');
function beginEndless(retry = false) {
  main.classList.add('endless');
  run = newEndless(retry ? run.course.seed : undefined);
  leaveTitle();
  landingTime = -Infinity;
  streak = longest = splash = 0;
  metres.textContent = '0';
  limit.textContent = 'm · Best ' + endlessBest().metres;
  result.hidden = true;
  cue.textContent = 'when the red tip is over a stone';
  play(retry ? 'retry' : 'select');
  last = performance.now();
  bay.focus({ preventScroll:true });
  render();
}

function choose(index, sound = 'select') {
  if (!courses[index]) return;
  main.classList.remove('endless');
  chart.close();
  win.close();
  landingTime = -Infinity;
  if (sound) bay.focus({ preventScroll: true });
  play(sound);
  selected = index;
  const refit = (run.course.region === 6) !== (courses[index].region === 6);
  run = start(courses[index]);
  streak = longest = 0;
  last = performance.now();
  splash = 0;
  limit.textContent = '/ ' + run.course.length + ' m';
  route.querySelector('span').textContent = (index+1) + '. ' + run.course.name;
  route.setAttribute('aria-label', 'Map · ' + run.course.name);
  try { localStorage.setItem(locationKey, run.course.name); } catch { /* session only */ }
  metres.textContent = 0;
  result.hidden = true;
  cue.textContent = 'when the red tip is over a stone';
  if (refit) fit();
  render();
}

function press(event) {
  const pointer = event?.type === 'pointerdown';
  if (document.hidden || menu.open || chart.open || win.open) return;
  const endless = run.course.endless;
  if (run.mode === 'clear') return;
  if (run.mode === 'miss') return endless ? beginEndless(true) : choose(selected, 'retry');
  const next = plant(run, shown);
  // Reject only a duplicate pointer miss. A legal catch, including grace, always wins.
  if (pointer && next.mode === 'miss' && performance.now()-landingTime < 80) return;
  landingTime = pointer && next.mode === 'swing' ? performance.now() : -Infinity;
  if (endless && next.mode === 'swing') advanceEndless(next);
  if (next.mode !== 'miss') next.wake = departure(run, shown, next);
  run = next;
  const credit = run.mode === 'miss' ? 0 : run.contact.credit;
  streak = credit ? streak + credit : 0;
  longest = Math.max(longest, streak);
  if (endless) limit.textContent = 'm · Best ' + recordEndless(run, longest).metres;
  if (run.mode !== 'miss') {
    run.contact.edge = !shown.hit || Math.abs(run.contact.error) > .8*shown.arcFor(shown.hit).span;
  }
  splash = 0;
  last = performance.now();
  metres.textContent = run.pivot.metres;
  result.hidden = run.mode === 'swing';
  if (result.hidden) {
    if (streak) landing.textContent = streak === 1 ? '✦ Perfect!' : '✦ Perfect ×' + streak;
    const pad = run.pivot;
    const boost = pad.rush && run.power;
    play(pad.reach > 1 ? 'spring' : boost ? 'charge' : streak ? 'perfect' : run.contact.edge ? 'edge' : 'plant', boost || streak);
    if (credit > 1) landing.textContent += ' (+' + credit + ')';
    else if (endless && streak && !pad.rush) landing.textContent += ' · Bigger pads!';
    if (pad.tempo && streak) landing.textContent += pad.tempo < 2 ? ' · Faster' : ' · Slower';
    if (pad.rush && streak) landing.textContent += boost ? ' · ' + boost + '/3' : ' · Chain reset';
    const gate = pad.junction || pad.key;
    const hint = pad.crumble ? 'Leave on this pass' : pad.gear ? 'Gear shifted · Gold open'
      : pad.flyTo ? 'Gold flies past once'
      : pad.next.some(b => b.gear) ? 'Diamond shifts the gears'
      : pad.reach < 1 ? 'Short stride' : pad.next.some(b => b.reach < 1) ? 'Purple shortens one stride'
      : pad.reach ? 'Long stride' : gate ? run.power === 3 ? 'Gold open' : 'Take the outer lane'
      : pad.rush ? (boost ? 'Chain ' + boost + '/3' : 'Chain reset') : pad.next.some(b => b.key) ? 'Diamond opens gold'
      : pad.next.some(b => b.reach) ? 'Coil extends one stride' : !endless ? run.course.hint
      : pad.next.some(b => b.rush) ? '3 first passes open gold'
      : pad.next.some(b => b.split) ? 'Pick a turn on the dial'
      : pad.next.some(b => b.slide) ? 'Ice slides after landing'
      : pad.next.some(b => b.phase !== undefined) ? 'Catch the bright core'
      : pad.next.length > 1 ? 'Gold skips a hop' : 'Perfects grow pads';
    cue.textContent = 'to plant · ' + hint;
  } else {
    const clear = run.mode === 'clear';
    play(clear ? 'clear' : (run.near ? 'rim' : 'miss') + run.course.region);
    outcome.textContent = clear ? 'Across!' : (run.near || run.age > run.breakAt)
      ? run.reason : miss[run.course.region];
    if (endless) {
      const best = endlessBest();
      details.textContent = run.pivot.metres + ' m · Best ' + best.metres + ' m' +
        '\nPads ' + run.hops + ' · Best ' + best.hops +
        '\nStreak ×' + longest + ' · Best ×' + best.streak;
      cue.textContent = 'to retry this route';
      render();
      return;
    }
    const improved = clear && run.stars > records[selected].stars;
    const best = finish(clear);
    const stats = 'Perfects ' + run.perfects + ' · Best ' + best.perfects +
      '\nStreak ×' + longest + ' · Best ×' + best.streak;
    if (clear) {
      result.hidden = true;
      document.querySelector('#finish').textContent = run.course.name + ' · ' + run.pivot.metres + ' m';
      const scores = [[run.hops, best.hops], [run.perfects, best.perfects], ['×'+longest, '×'+best.streak]];
      document.querySelectorAll('#score span').forEach((cell, i) => {
        cell.querySelector('b').textContent = scores[i][0];
        cell.querySelector('small').textContent = 'Best ' + scores[i][1];
      });
      const rating = document.querySelector('#rating');
      rating.querySelectorAll('.medal').forEach((star, i) => star.classList.toggle('earned', i < run.stars));
      rating.setAttribute('aria-label', run.stars + ' of 3 stars this run, best ' + best.stars);
      record.querySelector('strong').textContent = improved ? 'New best!' : 'Best ' + best.stars + '/3';
      record.querySelector('span').textContent = !run.stars ? 'Extra hops'
        : run.passes ? (run.passes === 1 ? '1 missed pass' : '2+ missed passes')
        : run.longArc ? 'Long dial turn'
        : run.perfects === run.hops ? 'Flawless crossing' : 'First pass on every hop';
      const dialRule = win.querySelector('#dialRule');
      if (dialRule) dialRule.hidden = !run.course.carry;
      showRules(false);
      // An older cached page may still contain only Retry and Map.
      const final = !winNext || selected === courses.length - 1;
      if (winNext) winNext.hidden = final;
      retry.classList.toggle('action', final);
      armSummary();
      releasing = event?.pointerId ?? event?.key;
      win.showModal();
      heading.focus({ preventScroll:true });
    } else {
      const label = run.hops ? run.hops + (run.hops === 1 ? ' hop' : ' hops') :
        run.near ? 'Just off the rim' : 'Wait for a lit stone';
      details.textContent = label + '\n' + stats;
      cue.textContent = 'to try again';
    }
  }
  render();
}

function key(event) {
  if (event.defaultPrevented || historyDialog?.open) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key.toLowerCase() === 'm' && !event.repeat) {
    toggleSound();
    return;
  }
  if (event.repeat && (event.code === 'Space' || event.key === 'Enter')) {
    event.preventDefault();
    return;
  }
  if (menu.open || settings.open || win.open) return;
  if (chart.open) {
    if (!event.repeat && /^[1-9]$/.test(event.key)) choose(Number(event.key)-1);
    return;
  }
  if (run.course.endless && event.key === 'Escape') return title();
  if (!run.course.endless && !event.repeat) {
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
    press(event);
  }
}
window.addEventListener('keydown', key);
window.addEventListener('keyup', event => { if (event.code === 'Space' || event.key === 'Enter') held = false; });
window.addEventListener('blur', () => { held = false; });
// Only a press starting inside the playfield may plant or retry.
bay.addEventListener('pointerdown', event => {
  if (!chart.open && event.isPrimary && event.button === 0) {
    press(event);
    // Keep the winning touch's synthetic mouse-down from moving dialog focus.
    if (win.open) event.preventDefault();
  }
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
  if (!resize(!menu.open && run.course.region === 6)) {
    dpi = 0;
    return;
  }
  dpi = devicePixelRatio;
  if (menu.open) drawMenu(quiet.matches ? 0 : menuTime);
  else if (shown) render();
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
canvas.addEventListener('contextrestored', restore);
quiet.addEventListener('change', scheduleFit);
new ResizeObserver(scheduleFit).observe(canvas);
title();
function animate(now) {
  if (!document.hidden) {
    if (dpi !== devicePixelRatio) fit();
    const dt = Math.min(.06, Math.max(0, now - last) / 1000);
    if (menu.open && !settings.open && dpi && !quiet.matches) {
      menuTime = (menuTime + dt) % menuDuration;
      drawMenu(menuTime);
    }
    if (menu.open || chart.open || (win.open && run.age >= .82)) {
      last = now;
      requestAnimationFrame(animate);
      return;
    }
    water += dt;
    if (run.mode === 'miss') splash += dt;
    else run.age += dt;
    // Expire on the active simulation clock, including the full rim grace.
    if (run.mode === 'swing' && run.age > run.breakAt) press();
    last = now;
    render();
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

'use strict';

const places = [
  { name: 'Bakery', who: 'Mara', role: 'baker', report: 'The dough is ready. I can’t start another batch with dry taps.',
    miss: 'Mara had to ration loaves.', win: 'Mara kept the windows full of bread.' },
  { name: 'Clinic', who: 'Sol', role: 'nurse', report: 'The waiting room is full. We’re down to the last jug.',
    miss: 'Sol moved appointments across town.', win: 'Sol kept the walk-in room open.' },
  { name: 'Flats', who: 'Nell', role: 'tenant rep', report: 'The whole stairwell is here with buckets. Any news?',
    miss: 'Nell organized bucket runs up six flights.', win: 'Nell finally took down the bucket rota.' },
  { name: 'School', who: 'Kit', role: 'caretaker', report: 'The lunch crew just called. Even the little sinks are dry.',
    miss: 'Kit sent classes home early.', win: 'Kit kept every class in session.' },
  { name: 'Market', who: 'Idris', role: 'grocer', report: 'Half the stalls are open already. We’ve got nothing for wash-up.',
    miss: 'Idris had to turn stallholders away.', win: 'Idris kept every stall trading.' },
  { name: 'Gardens', who: 'Bea', role: 'grower', report: 'The glasshouse is baking. The seed trays are the first to wilt.',
    miss: 'Bea lost a row of seedlings.', win: 'Bea saved every tray in the glasshouse.' }
];

// Fictional service links. Each interruption reaches both places on its line.
const lines = [
  { name: 'Bell Bridge', ends: [0, 1] },
  { name: 'Mill Lane', ends: [0, 2] },
  { name: 'East Hill', ends: [1, 3] },
  { name: 'Old Arch', ends: [2, 3] },
  { name: 'West Steps', ends: [2, 4] },
  { name: 'Glass Lane', ends: [3, 5] },
  { name: 'Ferry Bend', ends: [4, 5] }
];
const connected = site => lines.flatMap((line, i) => line.ends.includes(site) ? [i] : []);
const pair = i => lines[i].ends.map(s => places[s].name).join(' + ');

const shifts = [
  [0, 'Breakfast run', 'The clinic ordered sixty rolls. Their taps just went quiet, too.',
    'Sol sent the basket back empty and asked for seconds tomorrow.',
    'Sixty breakfast bags went out with just an apple.'],
  [3, 'School lunch', 'It’s soup day. The kids brought their own bowls.',
    'We served the last pot right as the bell rang.', 'We sent two hundred kids out for cold lunches.'],
  [2, 'Wash night', 'Everyone saved their best shirts for tomorrow’s fair.',
    'There’s a line of bright shirts across every balcony.', 'We’re wearing work clothes to the fair.'],
  [4, 'Opening the fair', 'The farmers drove through the night. Can I let them set up?',
    'Sold the first basket before the bunting went up.', 'The farmers drove home with their crates still full.'],
  [5, 'Plant sale', 'We promised every kid a living seedling to take home.',
    'You should see the parade of tiny tomato plants.', 'We handed out packets of seeds instead.'],
  [1, 'Late clinic', 'Our evening visitors have come straight from the fair.',
    'We got everyone seen before the last bus.', 'The last families went home without their checkups.'],
  [2, 'New neighbors', 'Moving vans are here. The top floor needs water before the keys change hands.',
    'The new family on six just put the kettle on.', 'Our new neighbors spent their first night in a motel.'],
  [0, 'Lunch orders', 'The mill crew paid for sandwiches on Friday. I owe them.',
    'Your crew got an extra loaf, too.', 'Had to refund the mill crew out of the tip jar.'],
  [5, 'Hot glass', 'The sun hit the west beds all day. One more dry shift and we lose them.',
    'Little green shoots, right through the cracks.', 'We pulled up the west beds before dark.'],
  [3, 'Field day', 'Every team needs somewhere to fill their bottles.',
    'Even the grown-ups ran the relay.', 'We cancelled the races. The kids kept their numbers on.'],
  [1, 'Visiting day', 'The mobile team is here for just one afternoon.',
    'All twelve visitors got a turn with the specialist.', 'The team drove on to the next town. We missed our slot.'],
  [4, 'Night market', 'First night market in ten years. Lights are up. Can we open?',
    'From the bridge you can see every lantern in the square.', 'We took the lights down without switching them on.'],
  [5, 'Harvest', 'One last rinse and we can send our greens up to the bakery.',
    'Mara got three full baskets for the pies.', 'We composted a whole basket of wilted greens.'],
  [0, 'Pie supper', 'The whole block is coming for supper. Can we get these pies in?',
    'Nell came back for the very last slice.', 'The ovens stayed cold. Nell brought sandwiches.'],
  [2, 'Homecoming', 'We’ve set a long table in the courtyard. The whole town is invited.',
    'All six neighborhoods pulled up chairs. We saved two for your crews.',
    'We packed up the tables. People left their little paper flags behind.']
];

// Each entry is a shift's new damage, as [line, crew steps]. Repeated damage
// adds work to an open job. It never cancels progress or a previous diagnosis.
const weeks = [
  {
    name: 'Fair week',
    calls: [
      [[0, 2], [4, 1]], [[5, 1]], [[3, 2]],
      [[6, 2], [1, 1]], [[5, 2]], [[2, 1]],
      [[4, 3]], [[0, 1], [6, 1]], [[5, 1]],
      [[3, 2], [6, 1]], [[2, 2]], [[4, 2]],
      [[6, 2], [0, 1]], [[1, 2]], [[3, 1]]
    ],
    crews: [2, 2, 2, 2, 2, 2, 2, 2, 1, 3, 2, 2, 2, 2, 2]
  },
  {
    name: 'Hard frost',
    calls: [
      [[0, 2], [6, 2]], [[3, 1]], [[1, 2]],
      [[4, 2], [2, 1]], [[6, 1]], [[0, 1]],
      // West Steps now collides with Mill Lane before the lone evening crew.
      [[3, 2], [6, 1]], [[1, 1], [4, 1]], [[5, 1]],
      [[2, 3]], [[0, 1], [4, 1]], [[6, 2]],
      [[5, 2], [1, 2]], [[0, 2]], []
    ],
    crews: [2, 2, 2, 2, 2, 2, 2, 2, 1, 3, 2, 2, 2, 2, 2]
  }
];
const crewCount = run => weeks[run.week].crews[run.turn] + Number(run.helper === 'crew');
const maxTrust = 12, capacity = 4, goal = 12;
const times = ['Morning', 'Noon', 'Evening'];
const day = n => Math.floor(n / 3) + 1;
const clock = n => `Day ${day(n)} · ${times[n % 3]}`;
const names = sites => sites.map(i => places[i].name).join(', ');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function start(week) {
  const run = {
    week, turn: 0, trust: 9, water: 3, kept: 0, repairs: 0,
    missed: places.map(() => 0), needs: lines.map(() => 0)
  };
  openShift(run);
  return run;
}

function openShift(run) {
  run.helper = '';
  run.known = run.needs.map(Boolean);
  for (const [id, damage] of weeks[run.week].calls[run.turn]) run.needs[id] += damage;
  run.radio = null;
  run.orders = [];
}

// Rebuild the projection from immutable starting balances and the short order
// list. Undo drops one order, including its cost. Radio information stays spent.
function project(run) {
  const left = run.needs.slice(), patch = new Set(), delivery = new Set();
  let crews = crewCount(run);
  for (const [kind, id] of run.orders) {
    if (kind === 'water') delivery.add(id);
    else {
      crews--;
      if (kind === 'repair') left[id]--;
      else patch.add(id);
    }
  }
  const broken = site => connected(site).filter(i => left[i] && !patch.has(i));
  // A finished repair frees water that is no longer needed.
  for (const id of delivery) if (!broken(id).length) delivery.delete(id);
  const dry = places.flatMap((p, i) => !delivery.has(i) && broken(i).length ? [i] : []);
  const priority = shifts[run.turn][0];
  const kept = !dry.includes(priority);
  const trust = Math.max(0, Math.min(maxTrust, run.trust + (dry.length ? -dry.length : 1) - (kept ? 0 : 2)));
  const water = run.water - delivery.size;
  const last = run.turn === shifts.length - 1 || !trust;
  const restock = last ? 0 : Math.min(capacity - water, crews + Number(run.turn % 3 === 2));
  const fixed = lines.flatMap((l, i) => run.needs[i] && !left[i] ? [i] : []);
  return { left, patch, delivery, crews, dry, kept, priority, trust, water, last, restock, fixed };
}

function canOrder(run, plan, kind, id) {
  if (kind === 'trace') return run.radio === null && connected(id).some(i => plan.left[i] && !run.known[i]);
  if (kind === 'water') return plan.water > 0 && plan.dry.includes(id);
  if (!plan.crews || !run.known[id] || !plan.left[id] || plan.patch.has(id)) return false;
  return kind === 'repair' || (kind === 'patch' && plan.left[id] > 1);
}

function order(run, kind, id) {
  if (!canOrder(run, project(run), kind, id)) return false;
  if (kind === 'trace') {
    run.radio = id;
    connected(id).forEach(i => { run.known[i] = true; });
  } else {
    run.orders.push([kind, id]);
  }
  return true;
}

function closeShift(run, plan) {
  run.needs = plan.left;
  run.trust = plan.trust;
  run.water = plan.water + plan.restock;
  run.kept += Number(plan.kept);
  run.repairs += plan.fixed.length;
  for (const site of plan.dry) run.missed[site]++;
  run.turn++;
  if (!plan.last) openShift(run);
}
function lendHand(run, helper) {
  if (!run.turn || run.turn % 3 || run.helper || !['crew', 'water'].includes(helper)) return;
  run.helper = helper;
  if (helper === 'water') run.water = Math.min(capacity, run.water + 2);
}


const byId = id => document.getElementById(id);
const icon = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><use href="#${name}"/></svg>`;
const sheet = byId('sheet');
const saveKey = 'downbeat.rillstead.2';
let game = start(0), selected = 0, logbook = [], receipt = null;
let town = false, doubleRepair = false, lineChoice = null;

function save(committed = false) {
  try {
    const entry = [game.radio, game.orders];
    sessionStorage.setItem(saveKey, JSON.stringify([game.week, selected, [...logbook, entry], committed, town, doubleRepair, lineChoice]));
  } catch { /* File previews or privacy settings may disable storage. */ }
}

// Persist just the player's inputs. Replay only legal orders, never stored markup.
function resume() {
  try {
    const [week, site, log, committed, wide, both, job] = JSON.parse(sessionStorage.getItem(saveKey));
    if (![0, 1].includes(week) || !Number.isInteger(site) || !places[site] ||
        !Array.isArray(log) || !log.length || log.length > shifts.length) return;
    const run = start(week);
    for (let i = 0; i < log.length; i++) {
      const [radio, orders, help] = log[i];
      if (radio !== null && (!Number.isInteger(radio) || !order(run, 'trace', radio))) return;
      if (!Array.isArray(orders) || orders.length > places.length + crewCount(run)) return;
      for (const [kind, id] of orders) {
        if (!['repair', 'patch', 'water'].includes(kind) || !Number.isInteger(id) || !order(run, kind, id)) return;
      }
      if (i < log.length - 1) {
        const plan = project(run);
        if (plan.last) return;
        closeShift(run, plan);
        lendHand(run, help);
      }
    }
    game = run;
    logbook = log.slice(0, -1);
    selected = site;
    // Legacy runs had no camera or grouped orders. Never group unrelated work.
    town = wide === true || !!site || (run.radio !== null && run.radio !== 0);
    doubleRepair = both === true && !run.turn && run.radio === 0 && run.orders.length >= 2 &&
      run.orders.slice(0, 2).every(([kind, id]) => kind === 'repair' && id === 0);
    lineChoice = Number.isInteger(job) ? job : null;
    return committed === true;
  } catch { /* Start clean if the session is missing or unreadable. */ }
}

// A single scene changes scale. The opening is a view onto turn one, never a
// scripted run. Anyone can zoom out and spend the radio on a different call.
function view() {
  if (game.turn || town || selected || game.orders.length) return 'town';
  return game.radio === null ? 'call' : game.radio === 0 ? 'bridge' : 'town';
}
const atlas = byId('atlas');
const desk = byId('desk');
const inactive = (plan, i) => !plan.left[i] || plan.patch.has(i);
const dryName = (p, site) => p.dry.includes(site) ? 'dry' :
  p.delivery.has(site) ? 'water delivered' : connected(site).some(i => p.patch.has(i)) ? 'patched' : 'has water';
const point = (id, close) => close ? [id ? 552 : 168, 288] :
  [id % 2 ? 630 : 210, 140 + Math.floor(id / 2) * 203];

function pipe(p, i, close, fresh = false) {
  if (!game.known[i] || !game.needs[i]) return '';
  const [from, to] = lines[i].ends;
  const [x, y] = point(from, close), [a, b] = point(to, close);
  const bend = x < 420 ? 65 : 775;
  const d = x === a ?
    `M${x} ${y} Q${bend} ${y} ${bend} ${y + 44} V${b - 44} Q${bend} ${b} ${a} ${b}` :
    `M${x} ${y} H${a}`;
  const state = !p.left[i] ? 'fixed' : p.patch.has(i) ? 'patched' : 'broken';
  const badge = state === 'broken' ? p.left[i] : state === 'patched' ? '+' : '✓';
  const cx = x === a ? bend : (x + a) / 2;
  const cy = y + (b - y) * .66;
  return `<g class="pipe ${state}${i === lineChoice ? ' current' : ''}${fresh ? ' fresh' : ''}">
    <path class="rim" d="${d}"/><path class="flow" pathLength="100" d="${d}"/>
    <g transform="translate(${cx} ${cy})">
      <circle r="${close ? 29 : 22}"/>
      ${close ? '<path d="M3-19 -13 3H-3L-6 19 13-4H3Z" fill="white"/>' :
        `<text y="9">${badge}</text>`}
    </g></g>`;
}

function drawMap(p, mode) {
  const wasTown = document.body.dataset.view === 'town';
  const close = mode === 'bridge';
  const body = document.body;
  body.dataset.view = mode;
  body.dataset.time = times[game.turn % 3];
  body.classList.toggle('frost', !!game.week);
  byId('clock').innerHTML = `${game.week ? icon('flake') + (mode === 'town' ? ' Hard frost · ' : ' Hard frost') : ''}${mode === 'town' ? clock(game.turn) : ''}`;
  const scenes = atlas.querySelectorAll('.scene');
  ['call', 'bridge', 'town'].forEach((v, i) => scenes[i].toggleAttribute('hidden', mode !== v));
  byId('shared').innerHTML = close ? pipe(p, 0, true) : '';
  const links = byId('links');
  const fixed = links.dataset.fixed?.split(',') || [];
  links.innerHTML = mode === 'town' ? lines.map((_, i) => pipe(p, i, false,
    p.fixed.includes(i) && !fixed.includes(String(i)))).join('') : '';
  links.dataset.fixed = p.fixed.join(',');
  for (const [i, person] of places.entries()) {
    const btn = byId('place' + i);
    btn.hidden = mode === 'call' || (close && i > 1);
    if (btn.hidden) continue;
    const [x, y] = point(i, close);
    const star = !close && p.priority === i;
    const dry = p.dry.includes(i);
    const changed = !dry && (p.delivery.has(i) || connected(i).some(j => game.needs[j]));
    const kind = p.delivery.has(i) ? 'drop' : 'check';
    btn.style.left = x / (close ? 7.2 : 8.4) + '%';
    btn.style.top = y / (close ? 5.4 : 7.2) + '%';
    const fresh = changed && (!wasTown || !btn.classList.contains('wet'));
    btn.className = 'place' + (fresh ? ' fresh' : '') + (dry ? ' dry' : changed ? ' wet' : '') + (star ? ' priority' : '');
    btn.setAttribute('aria-pressed', !close && i === selected);
    btn.setAttribute('aria-label', `${person.name}, ${dryName(p, i)}${star ? ', priority' : ''}${close ? ', open town map' : ''}`);
    const scale = i > 1 ? 1.33 : 1;
    btn.innerHTML = `<svg class="landmark" viewBox="-85 -87 170 174" aria-hidden="true">
      <ellipse rx="81" ry="10" cy="44" fill="#547752" opacity=".26" stroke="none"/>
      <use href="#site${i}" transform="scale(${scale})"/>
      </svg>
      <span class="sign">${star ? icon('star') : ''}${person.name}${!close && dry ?
        '<i>!</i>' : changed ? icon(kind) : ''}</span>`;
  }
}

const button = (action, label, kind = '', id, extra = '') =>
  `<button class="${kind}" data-do="${action}"${id == null ? '' : ` data-id="${id}"`} ${extra}>${label}</button>`;
const next = (label = 'Next call') => button('next', label + icon('arrow'), 'primary');
const townLink = () => button('town', icon('map') + 'See all calls', 'link');
const speaker = (name, glyph = 'signal') => `<p class="eyebrow">${icon(glyph)}${name}</p>`;
const quote = text => `<h2 class="quote">“${text}”</h2>`;
const trace = (id, label) => button('trace', label + icon('arrow'), 'primary', id, 'aria-describedby="once"') +
  '<p id="once" class="fine">One trace per shift. Can’t undo.</p>';

function firstCall() {
  return `${speaker('Mara at the bakery')}
    ${quote('The taps are dry! I’ve got sixty rolls to bake.')}
    <div class="actions">${trace(0, 'Trace the water line')}</div>
    ${townLink()}`;
}

function bridge(p) {
  // At this first choice there are no other orders. Preview either handoff
  // with the same restock and capacity rules used when ending the shift.
  const preview = orders => {
    const plan = project({...game, orders});
    return `<span>${count(plan.water + plan.restock, 'reserve')} next shift</span>`;
  };
  return `${speaker('Bell Bridge', 'map')}
    <h2>One break. Two dry taps.</h2>
    <p>The clinic shares the bakery’s pipe.</p>
    <div class="actions routes">
      ${button('both', icon('spanner') + 'Fix both taps<small>2 of 2 crews</small>' +
        preview([['repair', 0], ['repair', 0]]), 'primary', 0)}
      ${button('water', icon('drop') + 'Supply bakery' + cost(p.water, 'reserve') +
        preview([['water', 0]]), 'secondary', 0)}
    </div>
    <p class="fine">A one-shift delivery lets crews restock.</p>
    ${townLink()}`;
}

const forecastLabel = p => `${p.dry.length ? p.dry.length + ' dry' : 'All supplied'} · Trust ${game.trust} → ${p.trust}`;
function finishButton(p, style = 'link') {
  const label = p.last ? 'End week' : 'End shift';
  return button('end', label + icon('lock'), style, null,
    `aria-label="${label}, final${!p.trust ? ', trust reaches zero' : ''}"`);
}
const cost = (n, unit) => `<small>${n === 1 ? 'Last ' + unit : '1 of ' + count(n, unit)}</small>`;
const canHelp = (p, i) => canOrder(game, p, 'water', i) || canOrder(game, p, 'trace', i) ||
  connected(i).some(j => canOrder(game, p, 'repair', j));

function nextSite(p) {
  const options = p.dry.filter(i => i !== selected && canHelp(p, i));
  return options.find(i => i > selected) ?? options[0];
}

function waterOrder(p, secondary) {
  return button('water', icon('drop') + 'Send water' + cost(p.water, 'reserve'),
    secondary ? 'secondary' : 'primary', selected);
}

function workOptions(p, i, water) {
  const left = p.left[i];
  const other = lines[i].ends.find(j => j !== selected);
  const patch = left > 1 ? button('patch', 'Patch this shift' + cost(p.crews, 'crew'), 'secondary', i) : '';
  return `<p class="detail">Shared with ${places[other].name} · ${count(left, 'step')} left</p>
    <div class="actions">
      ${button('repair', icon('spanner') + (left > 1 ? 'Repair a step' : 'Fix the pipe') + cost(p.crews, 'crew'), 'primary', i)}
      ${patch && water ? `<div class="alternatives">${patch}${water}</div>` : patch || water}
    </div>`;
}

function call(p) {
  const {name, who, report} = places[selected];
  const priority = selected === p.priority;
  const links = connected(selected).filter(i => game.needs[i] && !inactive(p, i));
  const dry = p.dry.includes(selected);
  const delivery = p.delivery.has(selected);
  const heading = speaker(`${who} · ${name}${priority ? ' · Priority' : ''}`, priority ? 'star' : 'signal');
  const intro = !town && !game.turn && !selected;
  const jobs = links.filter(i => game.known[i] && p.crews);
  // When old and new damage overlap, the radio is one choice alongside
  // the known lines. Only the selected line needs to show its orders.
  if (canOrder(game, p, 'trace', selected)) jobs.unshift(-1);
  if (!jobs.includes(lineChoice)) lineChoice = jobs[0] ?? null;
  const nextId = nextSite(p);
  let content;
  let ending = false;
  if ((!dry && !jobs.length) || !canHelp(p, selected) || (intro && delivery)) {
    const patched = connected(selected).some(i => p.patch.has(i));
    const fixed = p.fixed.find(i => lines[i].ends.includes(selected));
    let title, line;
    if (dry) {
      title = 'Out of reserves';
      line = !p.crews ? 'All crews are out.' : 'Untraced breaks show up next shift.';
    } else if (delivery) {
      title = `Water for ${name}`;
      line = intro ? 'Mara can bake this shift. The clinic is still dry.' : 'This delivery lasts one shift.';
    } else if (patched) {
      title = 'Patched for now';
      line = 'The pipe needs a repair next shift.';
    } else if (!game.turn && fixed === 0) {
      title = 'Water’s back!';
      line = 'Mara can bake again. The clinic has water, too.';
    } else {
      title = p.dry.length ? `${name} has water` : 'All six supplied';
      line = fixed != null ? lines[fixed].name + ' repaired.' : '';
    }
    ending = nextId == null;
    content = `<h2>${title}</h2>${line ? `<p>${line}</p>` : ''}
      <div class="actions">${ending ? finishButton(p, 'primary') : next('Next call · ' + places[nextId].name)}</div>`;
  } else {
    const multiple = links.length > 1;
    const tabs = jobs.length > 1 ? `<div class="choices" aria-label="Broken pipes">${jobs.map(i =>
      button('line', i === -1 ? 'Untraced' : lines[i].name, 'link', i, `aria-pressed="${i === lineChoice}"`)).join('')}</div>` : '';
    const text = priority ? shifts[game.turn][2] : report;
    const title = multiple ? (links.length === 2 ? 'Two breaks' : 'Three breaks') :
      delivery ? 'Water delivered' : lineChoice != null && lineChoice >= 0 ? lines[lineChoice].name : '';
    const note = delivery ? 'Clear every break to recover this reserve.' :
      multiple ? (p.water ? 'Fix every break or send water.' : 'No reserves. Fix every break.') :
      !jobs.length ? (!p.crews ? 'All crews are out.' : 'Radio used. Repairs can start next shift.') : '';
    const water = dry && p.water ? waterOrder(p, jobs.length) : '';
    const action = lineChoice === -1 ? `<div class="actions">${trace(selected, 'Trace ' + name)}</div>` :
      lineChoice != null ? workOptions(p, lineChoice, water) : '';
    content = `${title ? `<h2>${title}</h2>` : quote(text)}
      ${note ? `<p class="fine">${note}</p>` : ''}${tabs}${action}
      ${lineChoice == null || lineChoice === -1 ? water : ''}`;
  }
  return `<div class="decision">${heading}${content}</div>
    <div class="forecast">
      ${game.orders.length ? button('undo', icon('back') + '<span>Undo</span>', 'link', null, 'aria-label="Undo last order"') : ''}
      ${button('forecast', forecastLabel(p) + icon('chevron'), 'link total' + (p.trust < game.trust ? ' loss' : ''), null, 'aria-haspopup="dialog"')}
      ${ending ? '' : finishButton(p)}
    </div>`;
}

function draw(message = '', focus = false) {
  const p = project(game);
  const mode = view();
  desk.innerHTML = mode === 'call' ? firstCall() : mode === 'bridge' ? bridge(p) : call(p);
  drawMap(p, mode);
  byId('announce').textContent = message && message + (mode === 'town' ? ' ' + forecastLabel(p) : '');
  save();
  if (!focus) return;
  const target = desk.querySelector('.primary:not([data-do="end"])') || desk.querySelector('h2');
  if (target?.tagName === 'H2') target.tabIndex = -1;
  target?.focus({preventScroll: true});
  if (target?.matches(':focus-visible')) target.scrollIntoView({block: 'nearest'});
}

function modal(kicker, title, body, actions) {
  sheet.innerHTML = `<div class="paper">
    <div>
      <div class="eyebrow">${kicker}</div>
      <h2 id="sheetTitle">${title}</h2>
      ${body}
    </div>
    <div class="buttons">${actions}</div>
  </div>`;
  sheet.setAttribute('closedby', receipt?.night || receipt?.last ? 'none' : 'closerequest');
  if (!sheet.open) sheet.showModal();
  const forward = sheet.querySelector('[data-do="close"]');
  if (forward) forward.focus({preventScroll: true});
  if (!forward || sheet.scrollHeight > sheet.clientHeight) {
    byId('sheetTitle').tabIndex = -1;
    byId('sheetTitle').focus();
  }
  sheet.scrollTop = 0;
}

const backButton = () => button('close', 'Back to town', 'primary');
const weekButtons = () => button('start', 'Restart week', 'secondary', game.week) +
  button('start', 'Try ' + weeks[1-game.week].name, 'secondary', 1-game.week);

function menu() {
  modal(weeks[game.week].name, clock(game.turn),
    `<p>${game.kept} of ${goal} priorities met · ${game.trust} trust</p>
    <p>Supply the starred call 12 times in five days. Keep trust above zero.</p>
    <details><summary>Controls &amp; rules</summary>
      <p>Select a place or press 1–6. Trace one call per shift. Other faults appear next shift.</p>
      <p>Each crew repairs one step. A patch covers a line for one shift. One reserve supplies a single place for one shift.</p>
      <p>Each dry place costs 1 trust, plus 2 for a missed star. Supply everyone for +1. Unused crews each refill a reserve. Mornings add one, up to four.</p>
      <p>Z undoes orders. Tracing and ending a shift are final. This tab saves progress when storage is available.</p>
    </details>`,
    button('close', 'Keep playing', 'primary') + button('restart', 'Restart or change week', 'secondary') +
    '<a href="../">Daily prototypes</a>');
}

function restart() {
  modal(weeks[game.week].name, 'Start over?',
    '<p>Starting a week clears this run. Hard frost brings a tougher set of breaks.</p>',
    button('close', 'Keep playing', 'primary') + weekButtons());
}

function breakdown(p) {
  const steps = lines.flatMap(({name}, i) => {
    const work = game.needs[i] - p.left[i];
    if (p.patch.has(i)) return [name + ' patched · ' + count(p.left[i], 'step') + ' left'];
    if (!work) return [];
    return [name + (p.left[i] ? ' · ' + count(p.left[i], 'step') + ' left' : ' repaired')];
  });
  if (p.delivery.size) steps.push('Water to ' + names([...p.delivery]));
  if (p.dry.length) steps.push('Still dry · ' + names(p.dry));
  return steps.map(x => `<p>${x}</p>`).join('');
}

function forecast() {
  const p = project(game);
  const cost = p.dry.length ? `−1 per dry place${p.kept ? '' : ', −2 for the missed priority'}` :
    game.trust === maxTrust ? 'Everyone supplied · trust is full' : 'Everyone supplied · +1 trust';
  const n = game.turn + 1;
  const preview = p.last ? (p.trust ? 'Last shift' : 'Zero trust ends your week.') :
    `Next · ${places[shifts[n][0]].name} · ${count(weeks[game.week].crews[n], 'crew')} · ${count(p.water + p.restock, 'reserve')}`;
  modal('If you end now', 'Trust ' + game.trust + ' → ' + p.trust,
    `<p>${cost}</p>
    <div class="breakdown">
      <p>${places[p.priority].name} · Priority ${p.kept ? 'met' : 'missed'}</p>
      ${breakdown(p)}
      <p>${count(p.crews, 'crew')} free · ${count(p.water, 'reserve')}${p.restock ? ' · +' + p.restock + ' at handoff' : ''}</p>
    </div>
    <p>${preview}</p>`, backButton());
}

// A pending handoff is saved as the just-finished turn. Replaying it applies
// exactly one settlement and still requires the original overnight choice.
function finish() {
  save(true);
  const p = project(game), n = game.turn;
  const [site, title, , win, loss] = shifts[n];
  const person = places[site];
  const summary = forecastLabel(p);
  const report = breakdown(p);
  const note = `<p class="result">${summary}</p>
    ${report ? `<details><summary>Shift details</summary>${report}</details>` : ''}`;
  logbook.push([game.radio, game.orders]);
  closeShift(game, p);
  receipt = {last: p.last, night: !p.last && game.turn % 3 === 0};
  if (p.last) {
    const open = game.needs.reduce((sum, steps) => sum + steps, 0);
    const result = !game.trust ? 'Council takeover' :
      game.kept === shifts.length && !open ? 'Every promise kept' :
      game.kept >= goal ? 'Rillstead holds together' : 'A town still waiting';
    const why = !game.trust ? 'Trust ran out. A missed priority costs 2 extra trust.' :
      game.kept < goal ? 'The town needed 12 priorities met.' :
      game.kept === shifts.length && !open ? 'All six neighborhoods have running water.' :
      'For a perfect week, meet all 15 priorities and finish every repair.';
    modal(weeks[game.week].name + ' · ' + clock(n), result,
      `<p>${why}</p>
      <p class="result">${game.kept} promises kept · ${count(game.repairs, 'repair')} · ${game.trust} trust</p>
      <details><summary>Around town</summary>
        ${places.map((place, i) => `<p><b>${place.name}</b> · ${game.missed[i] ? place.miss : place.win}</p>`).join('')}
        <p>${count(open, 'step')} unfinished</p>
      </details>`, weekButtons());
    return;
  }
  selected = shifts[game.turn][0];
  const week = weeks[game.week];
  const supply = Math.min(2, capacity - game.water);
  const nextPlace = places[selected].name;
  const help = receipt.night ? `<p>Morning at ${nextPlace} · ${count(week.crews[game.turn], 'crew')} · ${count(game.water, 'reserve')}</p>
    ${game.week && game.turn === 6 ? '<p>Two more breaks at noon, then one evening crew.</p>' : ''}
    <p><b>Choose morning help</b></p>` : '';
  modal(`${person.who} · ${title}`, p.kept ? 'Promise kept' : 'Promise missed',
    `<p class="voice">“${p.kept ? win : loss}”</p>${note}
    <p class="fine">${game.kept >= goal ? 'Goal met' : game.kept + ' of ' + goal + ' priorities met'}${p.restock ? ' · +' + count(p.restock, 'reserve') : ''}</p>`, receipt.night ?
      help + button('crew', icon('crew') + '+1 morning crew', 'primary') +
      button('supply', icon('drop') + (supply ? '+' + count(supply, 'reserve') : 'Reserves full'), 'secondary', null, supply ? '' : 'disabled') :
      button('close', `${times[game.turn % 3]} · ${nextPlace}` + icon('arrow'), 'primary'));
}

function choose(id) {
  selected = id;
  town = true;
  lineChoice = null;
  const p = project(game);
  draw(places[id].name + ' · ' + dryName(p, id), true);
}

function act(action, id) {
  if (sheet.open) {
    if (action === 'restart' && !receipt) return restart();
    if (action === 'start') {
      game = start(id);
      logbook = [];
      selected = shifts[0][0];
      town = false;
    } else if (receipt?.night) {
      if (!['crew', 'supply'].includes(action)) return;
      const help = action === 'crew' ? 'crew' : 'water';
      lendHand(game, help);
      logbook.at(-1).push(help);
    } else if (action !== 'close' || receipt?.last) return;
    sheet.close();
    if (receipt || action === 'start') {
      receipt = null;
      doubleRepair = false;
      lineChoice = null;
      draw(clock(game.turn), true);
    }
    return;
  }
  if (action === 'menu') return menu();
  if (action === 'forecast') return forecast();
  if (action === 'town') return choose(selected);
  if (action === 'site') return choose(id);
  if (action === 'line') {
    lineChoice = id;
    return draw(id === -1 ? 'Untraced break' : lines[id].name, true);
  }
  if (action === 'next') {
    const target = nextSite(project(game));
    if (target != null) choose(target);
    return;
  }
  if (action === 'end') return finish();
  if (action === 'undo') {
    if (!game.orders.length) return;
    const [kind, target] = game.orders.pop();
    if (doubleRepair && game.orders.length === 1) {
      game.orders.pop();
      doubleRepair = false;
    }
    selected = kind === 'water' ? target : lines[target].ends.includes(selected) ? selected : lines[target].ends[0];
    lineChoice = kind === 'water' ? null : target;
    return draw('Last order cancelled.', true);
  }
  if (action === 'both') {
    // Only the opening shortcut groups two ordinary repair steps for Undo.
    const before = project(game);
    if (view() !== 'bridge' || before.crews < 2 || before.left[0] !== 2) return;
    order(game, 'repair', 0);
    order(game, 'repair', 0);
    doubleRepair = true;
  } else if (!order(game, action, id)) return;
  if (action === 'trace') lineChoice = null;
  const p = project(game);
  const change = action === 'trace' ?
    connected(id).filter(i => p.left[i]).map(i => `${lines[i].name} connects ${pair(i)}, ${count(p.left[i], 'step')} left`).join('. ') :
    action === 'water' ? 'Water sent to ' + places[id].name + ' for this shift.' :
    lines[id].name + (p.patch.has(id) ? ' patched.' : p.left[id] ? ' · ' + count(p.left[id], 'step') + ' left.' : ' repaired.');
  draw(change, true);
}

for (let i = 0; i < places.length; i++) {
  const button = document.createElement('button');
  button.id = 'place' + i;
  button.dataset.do = 'site';
  button.dataset.id = i;
  byId('sites').append(button);
}
// A browser close request can be non-cancelable immediately after reload.
sheet.addEventListener('close', () => {
  if (!sheet.open && (receipt?.night || receipt?.last)) sheet.showModal();
});
sheet.addEventListener('cancel', event => {
  event.preventDefault();
  act('close');
});
document.addEventListener('click', event => {
  const button = event.target.closest('button[data-do]');
  if (button && !button.disabled) act(button.dataset.do, Number(button.dataset.id));
});
document.addEventListener('keydown', event => {
  if (event.metaKey || event.altKey || event.ctrlKey) return;
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  if (sheet.open && event.key === 'Escape' && (receipt?.night || receipt?.last)) event.preventDefault();
  if (sheet.open || event.repeat) return;
  if (/^[1-6]$/.test(event.key)) {
    const id = Number(event.key) - 1;
    choose(id);
  }
  if (event.key.toLowerCase() === 'z') act('undo');
});
const showReceipt = resume();
draw();
if (showReceipt) finish();

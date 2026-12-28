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

function save(committed = false) {
  try {
    const entry = [game.radio, game.orders];
    sessionStorage.setItem(saveKey, JSON.stringify([game.week, selected, [...logbook, entry], committed]));
  } catch { /* File previews or privacy settings may disable storage. */ }
}

// Persist just the player's inputs. Replay only legal orders, never stored markup.
function resume() {
  try {
    const [week, site, log, committed] = JSON.parse(sessionStorage.getItem(saveKey));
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
    return committed === true;
  } catch { /* Start clean if the session is missing or unreadable. */ }
}

function meter(symbol, name, value, max, color) {
  return `<div class="meter ${color}">
    ${icon(symbol)}<div><span>${name}</span>
      <strong>${value} <small>/ ${max}</small></strong>
    </div>
    <div class="pips" aria-hidden="true">${Array.from({length: max}, (_, i) =>
      `<i class="${i < value ? 'lit' : ''}"></i>`).join('')}</div>
  </div>`;
}

function drawMeters(p) {
  const n = game.turn;
  document.body.dataset.time = times[n % 3];
  document.body.classList.toggle('frost', game.week === 1);
  byId('meters').innerHTML = `
    <div class="when">
      <span>Day ${day(n)} of 5<span class="week"> · ${weeks[game.week].name}</span></span>
      <strong>${times[n % 3]}</strong>
      <div class="ticks" aria-hidden="true">${shifts.map((_, i) =>
        `<i class="${i <= n ? 'lit' : ''}"></i>`).join('')}</div>
    </div>
    ${meter('crew', 'Crews free', p.crews, crewCount(game), 'yellow')}
    ${meter('drop', 'Reserves', p.water, capacity, 'blue')}
    ${meter('heart', 'Trust', game.trust, maxTrust, 'coral')}`;
}

const point = site => [site % 2 ? 580 : 180, 90 + Math.floor(site / 2) * 190];
function status(p, site) {
  if (p.dry.includes(site)) return ['dry', '! Dry'];
  if (p.delivery.has(site)) return ['sent', 'Water'];
  if (connected(site).some(i => p.patch.has(i))) return ['sent', 'Patch'];
  return ['ok', '✓ On'];
}

function drawMap(p) {
  byId('links').innerHTML = lines.map(({ends}, i) => {
    const [x, y] = point(ends[0]), [a, b] = point(ends[1]);
    const live = game.known[i] && game.needs[i];
    const state = !live ? '' : !p.left[i] ? 'fixed' : p.patch.has(i) ? 'covered' : 'fault';
    const badge = {fixed: '✓', covered: '+', fault: String(p.left[i])}[state];
    const bend = x < 380 ? 58 : 696;
    // Keep vertical badges below the neighborhood signs on small maps.
    const badgeY = x === a ? b - 55 : y;
    const path = x === a ? `M${x} ${y} Q${bend} ${y} ${bend} ${y + 44} V${b - 44} Q${bend} ${b} ${a} ${b}` :
      `M${x} ${y} H${a}`;
    return `<g class="route ${state}">
      <path d="${path}"/><path d="${path}"/>
      ${live ? `<g transform="translate(${x === a ? bend : (x+a)/2} ${badgeY})">
        <circle r="17"/><text y="7">${badge}</text></g>` : ''}
    </g>`;
  }).join('');
  for (const [i, place] of places.entries()) {
    const [x, y] = point(i);
    const [style, label] = status(p, i);
    const star = i === p.priority;
    const btn = byId('place' + i);
    btn.className = 'place ' + style;
    btn.style.left = x / 7.6 + '%';
    btn.style.top = y / 5.7 + '%';
    btn.setAttribute('aria-pressed', i === selected);
    btn.setAttribute('aria-label', `${place.name}, ${label}${star ? ', priority' : ''}${game.missed[i] ? ', previously dry ' + count(game.missed[i], 'shift') : ''}`);
    btn.innerHTML = `<svg class="landmark" viewBox="-64 -56 128 108" aria-hidden="true">
      <ellipse rx="56" ry="12" cy="33" fill="#365d46" opacity=".35"/><use href="#site${i}"/>
      </svg><span class="sign">${star ? icon('star') : ''}${place.name}<b>${label}</b></span>`;
  }
  const next = game.turn + 1;
  byId('mapNote').innerHTML = `<span>${icon('star')} ${game.kept >= goal ? game.kept + ' kept · Goal met' : game.kept + '/' + goal + ' priorities met'}</span>
    <span>${next < shifts.length ? `Next · ${places[shifts[next][0]].name} · ${count(weeks[game.week].crews[next], 'crew')}` : 'Last shift of the week'}</span>`;
}

function job(p, id) {
  const cost = p.left[id];
  const done = !cost || p.patch.has(id);
  const note = !cost ? 'Repaired' : p.patch.has(id) ? 'Patched for this shift' : count(cost, 'step') + ' left';
  const reason = p.crews ? '' : ' disabled';
  return `<div class="job ${done ? 'done' : ''}">
    <div class="spread"><strong>${lines[id].name}</strong><b>${note}</b></div>
    <div class="pair">${pair(id)}</div>
    ${done ? '' : `<div class="row">
      <button class="work" data-do="repair" data-id="${id}"${reason}
        aria-label="Repair ${lines[id].name}, one crew, ${note}">${icon('spanner')} Repair <small>1 crew</small></button>
      ${cost > 1 ? `<button data-do="patch" data-id="${id}"${reason}
        aria-label="Patch ${lines[id].name} for this shift, one crew">${icon('patch')} Patch <small>1 crew</small></button>` : ''}
    </div>`}
  </div>`;
}

function drawCall(p) {
  const person = places[selected], [, title, story] = shifts[game.turn];
  const isPriority = selected === p.priority;
  const [style, label] = status(p, selected);
  const links = connected(selected).filter(i => game.needs[i]);
  const unknown = links.some(i => !game.known[i]);
  const known = links.filter(i => game.known[i]).sort((a, b) => game.needs[b] - game.needs[a]);
  const work = known.some(i => p.left[i] && !p.patch.has(i));
  const heavy = known.some(i => p.left[i] > 1 && !p.patch.has(i));
  const need = p.dry.includes(selected);
  const hasNext = p.dry.some(i => i !== selected);
  const waterHint = !need ? (p.delivery.has(selected) ? 'Delivery queued' : 'Has water') :
    !p.water ? 'No reserves' : '1 reserve';
  const response = p.delivery.has(selected) ? 'Water is on the way.' : !need ? 'The taps are running here.' : '';
  byId('desk').innerHTML = `
    <button class="priority" data-do="site" data-id="${p.priority}">
      ${icon('star')}<span><small>Priority · ${places[p.priority].name}</small>${title}</span>
      <b>${p.kept ? 'Covered' : 'At risk'}</b>
    </button>
    <div class="projection ${p.trust < game.trust ? 'loss' : ''}">
      <strong>Trust ${game.trust} → ${p.trust} (${trustChange(p)})</strong>
      <span>${count(p.crews, 'crew')} · ${count(p.water, 'reserve')}</span>
    </div>
    <div class="ticket">
      <div class="spread">
        <h2>${person.name} <span class="status ${style}">${label}</span></h2>
        <button data-do="next" class="link" ${hasNext ? 'aria-label="Next call, dry neighborhood"' : 'disabled'}>${hasNext ? 'Next call ' + icon('arrow') : need ? 'Last dry call' : 'All supplied'}</button>
      </div>
      <p class="caller">${person.who} · ${person.role}${game.missed[selected] ? ' · Dry for ' + count(game.missed[selected], 'shift') + ' so far' : ''}</p>
      <p class="quote">“${isPriority ? story : response || person.report}”</p>
      ${unknown ? (game.radio === null ? `<div class="trace">
          <button class="work" data-do="trace" data-id="${selected}">${icon('radio')} Trace call <small>Once per shift · final</small></button>
          <p>Reveal shared faults. No undo. Other calls are diagnosed next shift.</p>
          ${game.turn === 0 ? '<p class="rule">Each dry place costs 1 trust. The starred priority costs 2 more. Supply all six for +1.</p>' : ''}
        </div>` :
        `<p class="waiting">Radio used at ${places[game.radio].name}. Untraced faults will be identified next shift.</p>`) : ''}
      ${known.map(i => job(p, i)).join('')}
      ${work ? `<p class="hint">${!p.crews ? 'All crews assigned. Undo an order to free one.' :
        'Each repair clears one step.' + (heavy ? ' A patch lasts this shift only.' : '')}</p>` : ''}
      ${links.length > 1 && need ? '<p class="waiting">This place needs every fault cleared or a water delivery.</p>' : ''}
      ${!links.length ? `<p class="waiting">Shared lines to ${connected(selected).map(i =>
        places[lines[i].ends.find(j => j !== selected)].name).join(', ')} are clear. Choose another call on the map.</p>` : ''}
      ${links.length ? `<div class="water">
        <button data-do="water" data-id="${selected}" ${need && p.water ? '' : 'disabled'}>
          ${icon('drop')} Send water <small>${waterHint}</small>
        </button>
        <p>${need && !p.water ? 'Idle crews refill reserves after the shift.' :
          `Covers ${person.name} alone for this shift. No crew needed.`}</p>
      </div>` : ''}
    </div>`;
}

function trustChange(p) {
  const delta = p.trust - game.trust;
  return delta < 0 ? '−' + -delta : '+' + delta;
}

function forecast(p) {
  const change = trustChange(p);
  const countDry = p.dry.length;
  const reason = countDry ? `${countDry} dry${p.kept ? '' : ' · priority at risk'}` : 'All six supplied';
  const totals = new Map();
  for (const [kind, id] of game.orders) {
    const label = kind === 'water' ? (p.delivery.has(id) ? 'Water to ' + places[id].name : 'Reserve returned') :
      (kind === 'repair' ? 'Repair ' : 'Patch ') + lines[id].name;
    totals.set(label, (totals.get(label) || 0) + 1);
  }
  const work = [...totals].map(([label, n]) => n > 1 ? label + ' ×' + n : label);
  byId('dispatch').innerHTML = `
    <div class="orders">
      <button data-do="undo"${game.orders.length ? '' : ' disabled'}>${icon('back')} Undo</button>
      <div>
        <strong class="${p.trust < game.trust ? 'warning' : ''}">${reason} → ${p.trust ? change + ' trust' : 'Trust hits zero'}</strong>
        <p>${work.length ? work.join(' · ') : game.radio === null ? 'No orders to undo' : 'No orders to undo · Trace is final'}${p.restock ? ' · +' + p.restock + ' reserve' + (p.restock === 1 ? '' : 's') + ' next shift' : ''}</p>
      </div>
    </div>
    <button class="primary" data-do="end">End shift <small>Final</small></button>`;
}

function draw(message = '') {
  const active = document.activeElement?.dataset;
  const p = project(game);
  drawMeters(p);
  drawMap(p);
  drawCall(p);
  forecast(p);
  byId('announce').textContent = message && `${message} Projected trust ${p.trust}, change ${trustChange(p)}.`;
  if (active?.do) {
    const match = document.querySelector(`[data-do="${active.do}"]${active.id == null ? '' : `[data-id="${active.id}"]`}:not(:disabled)`);
    if (match) match.focus({preventScroll: true});
    else (byId('desk').querySelector('.ticket button[data-id]:enabled') ||
      byId('desk').querySelector('button[data-do="next"]:enabled') ||
      byId('dispatch').querySelector('button[data-do="end"]')).focus({preventScroll: true});
    if (document.activeElement.matches(':focus-visible')) document.activeElement.scrollIntoView({block: 'nearest'});
  }
  save();
}

function modal(kicker, title, body, actions) {
  sheet.innerHTML = `<div class="paper">
    <div class="eyebrow">${kicker}</div>
    <h2 id="sheetTitle">${title}</h2>
    ${body}
    <div class="buttons">${actions}</div>
  </div>`;
  sheet.setAttribute('closedby', receipt?.night || receipt?.last ? 'none' : 'closerequest');
  if (!sheet.open) sheet.showModal();
  if (sheet.scrollHeight > sheet.clientHeight) {
    byId('sheetTitle').tabIndex = -1;
    byId('sheetTitle').focus();
  }
  sheet.scrollTop = 0;
}

function guide() {
  modal('Field manual · 5 days / 15 shifts', 'Keep Rillstead running', `
    <p>Meet <b>${goal} priorities</b> in five days and keep town trust above zero. The star marks this shift’s promise. Select a neighborhood to read its call. ${topTier}</p>
    <ol>
      <li><b>Trace one call</b> by radio each shift. This reveals every fault there and who shares it. Other reports are traced automatically at handoff.</li>
      <li><b>Repair</b> both ends with one crew per step. The number on a line is the work left. Partial work stays. Even repaired lines can develop new faults later.</li>
      <li><b>Patch</b> a long job with one crew to cover that line for one shift. A place needs all its lines working. <b>Send water</b> to bypass every break at one place for a shift. Unneeded deliveries return to the reserves.</li>
      <li><b>End shift</b> locks orders. Each idle crew brings one reserve, plus one each new morning, up to four. At night choose extra help for the morning. Undo revises orders. A radio call can’t be taken back.</li>
    </ol>
    <p><b>Trust</b> drops by 1 per dry place and 2 more for a missed priority. Supply everyone to gain 1. Zero ends the run.</p>
    <p class="quiet">Tap or use Tab and Enter. Keys 1–6 select places in reading order. Z undoes an order. With tab storage, reload restores orders, pending choices or results. Restart clears the run after confirmation.</p>`,
    '<button class="primary" data-do="close">Back to work</button>');
}

const weekButtons = () => `<button class="primary" data-do="start" data-id="${game.week}">${icon('reset')} Restart week</button>
  <button data-do="start" data-id="${1-game.week}">Try ${weeks[1-game.week].name}${game.week ? '' : ' · harder'}</button>`;

function restart() {
  modal(weeks[game.week].name, 'Start over?',
    '<p>This will clear your current dispatches. Replay the same calls or try another incident schedule.</p>',
    `<button data-do="close">Keep playing</button>${weekButtons()}`);
}

const topTier = 'Best ending requires positive trust, all 15 promises and no unfinished lines.';
function resultTip(p, complete) {
  if (complete) return 'All fifteen priorities met. Every shared line is working again.';
  const open = lines.flatMap((line, i) => game.needs[i] ? [line.name] : []);
  const steps = game.needs.reduce((a, b) => a + b, 0);
  const backlog = steps ? ` ${count(steps, 'step')} left on ${open.join(', ')}.` : '';
  const orders = logbook.flatMap(entry => entry[1]);
  const patches = orders.filter(([kind]) => kind === 'patch').length;
  let tip;
  if (!game.trust) {
    if (!orders.length) tip = 'No orders sent. Trace Bakery and repair Bell Bridge twice to supply two places.';
    else if (patches && steps) tip = `${count(patches, 'patch order')} expired. Finish a shared line with permanent repairs before the work piles up.`;
    else if (!p.kept) tip = 'The missed star cost 2 extra trust. Save a reserve for the priority or patch its line before ending the shift.';
    else tip = 'One trust lost per dry place. Target a shared line that brings both ends back on.';
    tip = 'Trust ran out. ' + tip;
  } else if (game.kept < goal) tip = 'Below 12 priorities. Hold a reserve for a star with several faults.';
  else tip = 'Weekly goal met. ' + (game.kept < shifts.length ? 'Try saving water for each missed star.' : 'Finish the remaining work for the best ending.');
  return tip + backlog + ' ' + topTier;
}

function finish() {
  // Replay this committed ticket from its opening balances until the receipt
  // is dismissed. Only then save the next shift with its chosen helper.
  save(true);
  const p = project(game);
  const n = game.turn;
  const [site, title, , win, loss] = shifts[n];
  const person = places[site];
  // Give the most frequently affected neighbor the floor on the receipt.
  const neighbor = p.dry.filter(i => i !== site).sort((a, b) => game.missed[b] - game.missed[a])[0];
  const details = [
    ...p.fixed.map(i => `Repaired ${lines[i].name} · ${pair(i)}`),
    p.patch.size && 'Patch expires on ' + [...p.patch].map(i => lines[i].name).join(', '),
    p.delivery.size && 'Water delivered to ' + names([...p.delivery]),
    p.dry.length && 'Dry this shift · ' + names(p.dry)
  ].filter(Boolean);
  const before = game.trust;
  const outcome = `<p class="quote">“${p.kept ? win : loss}”</p>
    <p class="caller">${person.who} · ${person.name}</p>
    ${neighbor != null ? `<p class="elsewhere"><b>${places[neighbor].name}</b> · ${count(game.missed[neighbor] + 1, 'dry shift')} · ${places[neighbor].miss}</p>` : ''}
    <div class="receipt">
      ${details.map(item => `<p>${item}</p>`).join('')}
      <p>Trust ${before} → ${p.trust} · ${p.dry.length ?
        `${p.dry.length} dry${p.kept ? '' : ', plus 2 lost for the priority'}` : 'Everyone supplied'}</p>
    </div>`;
  logbook.push([game.radio, game.orders]);
  closeShift(game, p);
  receipt = { last: p.last, night: !p.last && game.turn % 3 === 0 };
  if (p.last) {
    const complete = game.trust && game.kept === shifts.length && !game.needs.some(Boolean);
    const result = !game.trust ? 'Council takeover' : complete ? 'Every promise kept' :
      game.kept >= goal ? 'Rillstead holds together' : 'A town still waiting';
    const tip = resultTip(p, complete);
    modal(`${weeks[game.week].name} · ${clock(n)}`, result,
      `<p>${tip}</p><b>${game.kept} promises kept · ${game.repairs} repairs · ${game.trust} trust</b>
      ${outcome}<p class="quiet">Reload keeps this result with tab storage. Choose a week below to start fresh.</p><h3>Around town</h3>
      <ul class="neighbors">${places.map((place, i) =>
        `<li><strong>${place.name} · ${game.missed[i]} dry</strong> ${game.missed[i] ? place.miss : place.win}</li>`).join('')}</ul>`,
      weekButtons());
  } else {
    selected = shifts[game.turn][0];
    const week = weeks[game.week];
    const morning = week.crews[game.turn];
    const supply = Math.min(2, capacity - game.water);
    const pressure = game.week === 1 && game.turn === 6 ?
      '<p>Frost warning · Two more faults at noon, then one evening crew. Save water for overlapping calls.</p>' : '';
    const preview = `<div class="preview"><b>${clock(game.turn)} · ${places[selected].name}</b>
      <p>${shifts[game.turn][1]} · ${count(morning, 'crew')} · ${count(game.water, 'reserve')}${p.restock ? ' (+' + p.restock + ')' : ''}</p>
      ${pressure || (!receipt.night && week.calls[game.turn].length > 1 ? '<p>Two new faults expected.</p>' : '')}
      ${receipt.night ? `<p>${count(week.calls[game.turn].length, 'new fault')} expected at dawn. ${p.kept ? person.who + ' offers' : 'Volunteers offer'} help. Pick one. Reload keeps this choice pending if storage is available.</p>` : ''}</div>`;
    modal(`${clock(n)} · ${title}`, p.kept ? 'Promise kept' : 'Promise missed',
      outcome + preview, receipt.night ? `<button class="primary" data-do="crew">${icon('crew')} +1 morning crew</button>
        <button data-do="supply"${supply ? '' : ' disabled'}>${icon('drop')} ${supply ? '+' + count(supply, 'reserve') : 'Reserves full'}</button>` :
        `<button class="primary" data-do="close">Next shift ${icon('arrow')}</button>`);
  }
}

function choose(id) {
  selected = id;
  const p = project(game);
  draw(places[id].name + ' · ' + status(p, id)[1]);
}

function act(action, id) {
  if (sheet.open) {
    if (action === 'start') {
      game = start(id);
      logbook = [];
      selected = shifts[0][0];
    } else if (receipt?.night) {
      if (!['crew', 'supply'].includes(action)) return;
      const help = action === 'crew' ? 'crew' : 'water';
      lendHand(game, help);
      logbook.at(-1).push(help);
    } else if (action !== 'close' || receipt?.last) return;
    sheet.close();
    if (receipt || action === 'start') {
      receipt = null;
      draw(clock(game.turn));
      window.scrollTo(0, 0);
      byId('place' + selected).focus({preventScroll: true});
    }
    return;
  }
  if (action === 'guide') return guide();
  if (action === 'restart') return restart();
  if (action === 'site') {
    choose(id);
    if (matchMedia('(max-width: 770px)').matches && !document.activeElement.matches(':focus-visible')) {
      byId('desk').querySelector('.ticket button[data-id]')?.scrollIntoView({block: 'nearest'});
    }
    return;
  }
  if (action === 'next') {
    const dry = project(game).dry;
    if (dry.length) choose(dry.find(i => i > selected) ?? dry[0]);
    return;
  }
  if (action === 'end') return finish();
  if (action === 'undo') {
    if (!game.orders.length) return;
    const [kind, target] = game.orders.pop();
    selected = kind === 'water' ? target : lines[target].ends.includes(selected) ? selected : lines[target].ends[0];
    return draw('Last order cancelled.');
  }
  if (!order(game, action, id)) return;
  const p = project(game);
  const change = action === 'trace' ?
    connected(id).filter(i => p.left[i]).map(i => `${lines[i].name} connects ${pair(i)}, ${count(p.left[i], 'step')} left`).join('. ') :
    `${action} ordered. ${p.dry.length ? 'Still dry · ' + names(p.dry) : 'All neighborhoods supplied'}. ${count(p.crews, 'crew')} left.`;
  draw(change);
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
    byId('place' + id).focus();
  }
  if (event.key.toLowerCase() === 'z') act('undo');
});
const showReceipt = resume();
draw();
if (showReceipt) finish();

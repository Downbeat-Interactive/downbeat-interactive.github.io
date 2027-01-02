export const starRow = n => '★'.repeat(n) + '☆'.repeat(3-n);

// Each band carries one region. On phones fold the six stops into two
// rows so the labels and reachable touch areas stay comfortably separated.
// Leave breathing room around the clock, temple, volcano and beacon.
const wide = [
  [[8,57],[23,41],[39,19],[61,27],[76,61],[92,24]],
  [[8,57],[24,33],[39,23],[61,27],[76,58],[92,26]],
  [[8,58],[24,23],[40,61],[59,56],[75,21],[92,37]],
  [[8,60],[23,22],[39,57],[60,61],[76,29],[92,24]],
  [[8,55],[23,60],[39,21],[61,26],[76,57],[92,22]],
  [[8,58],[23,24],[39,61],[60,53],[77,38],[92,19]],
  [[8,58],[24,43],[39,22],[61,24],[76,62],[92,22]]
];
const tall = [[16,72],[47,68],[81,72],[84,22],[53,15],[19,22]];
const ns = 'http://www.w3.org/2000/svg';
const el = tag => document.createElement(tag);
const svg = tag => document.createElementNS(ns, tag);
const position = (item, [x,y]) => {
  item.style.left = x + '%';
  item.style.top = y + '%';
};

export function buildMap(courses, records, choose) {
  const world = document.querySelector('#world');
  const atlas = document.querySelector('#atlas');
  const portrait = matchMedia('(max-aspect-ratio: 1/1), (max-width: 680px)');
  const path = document.querySelector('#trail');
  const links = courses.slice(1).map(() => {
    const line = svg('path'), dots = svg('path');
    path.append(line, dots);
    return [line, dots];
  });
  const pick = document.querySelector('#pick');
  function showBest(i) {
    const { perfects, streak, hops } = records[i];
    pick.firstChild.textContent = courses[i].name + ' · Best' + (Number.isFinite(hops) ? ' '+hops+' hops' : '');
    pick.lastChild.textContent = 'Perfects ' + (perfects ?? '—') + ' · Streak ' + (streak === null ? '—' : '×'+streak);
  }
  const nodes = courses.map((course,i) => {
    const pin = el('button'), number = el('b'), label = el('span');
    pin.className = 'pin';
    number.textContent = i+1;
    label.textContent = course.name;
    if (i<9) pin.setAttribute('aria-keyshortcuts', String(i+1));
    pin.append(number, label, el('small'));
    pin.addEventListener('focus', () => showBest(i));
    pin.addEventListener('mouseenter', () => showBest(i));
    pin.addEventListener('mouseleave', () => {
      const index = nodes.indexOf(world.querySelector('.pin:focus') || world.querySelector('.pin[aria-current=true]'));
      if (index >= 0) showBest(index);
    });
    pin.addEventListener('click', () => choose(i));
    atlas.append(pin);
    return pin;
  });

  function layout() {
    const vertical = portrait.matches;
    const coords = courses.map(({region}, i) => {
      const [x,y] = (vertical ? tall : wide[region])[i%6];
      return [!vertical && region%2 ? 100-x : x, ((6-region)*100+y)/7];
    });
    // Cubic tangents keep the trail continuous through each hairpin.
    const tangent = i => {
      const [x, y] = coords[Math.max(0,i-1)];
      const [u, v] = coords[Math.min(coords.length-1,i+1)];
      return [(u-x)*.19, (v-y)*.19];
    };
    nodes.forEach((node,i) => {
      position(node, coords[i]);
      if (!i) return;
      const [x,y] = coords[i-1], [u,v] = coords[i];
      const [a,b] = tangent(i-1), [c,e] = tangent(i);
      const d = 'M'+x+' '+y+' C'+(x+a)+' '+(y+b)+' '+(u-c)+' '+(v-e)+' '+u+' '+v;
      for (const line of links[i-1]) line.setAttribute('d',d);
    });
  }
  layout();
  portrait.addEventListener('change', layout);

  function reveal(pin) {
    if (!pin) return;
    const band = atlas.offsetHeight/7;
    const row = 6 - courses[nodes.indexOf(pin)].region;
    const fit = Math.floor((world.clientHeight+1)/band);
    world.scrollTop = fit ? (row-Math.floor(fit/2))*band
      : pin.offsetTop+20-world.clientHeight/2;
  }
  new ResizeObserver(() => {
    if (world.clientHeight) reveal(world.querySelector('.pin:focus') || world.querySelector('.pin[aria-current=true]'));
  }).observe(world);

  const advance = document.querySelector('#advance');
  advance.addEventListener('click', () => choose(Number(advance.value)));

  function open(index) {
    const best = records.map(record => record.hops);
    // Follow the last played crossing, independent of hover or keyboard focus.
    const inRun = !document.querySelector('#close').hidden;
    const next = inRun || Number.isFinite(best[index]) ? index+1 : index;
    advance.hidden = !courses[next];
    document.querySelector('#mapTitle').hidden = !advance.hidden;
    if (!advance.hidden) {
      advance.value = next;
      advance.textContent = 'Next level · ' + (next+1) + ' ›';
      advance.setAttribute('aria-label', 'Next level · ' + (next+1) + '. ' + courses[next].name);
    }
    const progress = document.querySelector('#progress');
    progress.textContent = best.filter(Number.isFinite).length + ' / ' + courses.length;
    progress.setAttribute('aria-label', progress.textContent + ' crossings cleared');
    nodes.forEach((pin,i) => {
      const done = Number.isFinite(best[i]);
      pin.classList.toggle('cleared', done);
      pin.lastChild.textContent = done ? starRow(records[i].stars) : '';
      pin.setAttribute('aria-current', String(i===index));
      pin.setAttribute('aria-label', (i+1)+'. '+courses[i].name+
        (done ? ', cleared, best '+best[i]+' hops, '+records[i].stars+' of 3 stars, shortest route '+courses[i].first.minimum+' hops' : ', '+courses[i].length+' metres')+
        (records[i].perfects === null ? '' : ', best '+records[i].perfects+(records[i].perfects===1?' perfect':' perfects')+', streak '+records[i].streak));
      if (links[i]) links[i][1].classList.toggle('lit', done);
    });
    showBest(index);
    nodes[index].focus({ preventScroll:true });
    reveal(nodes[index]);
  }

  world.addEventListener('keydown', event => {
    const i = nodes.indexOf(event.target);
    if (i<0) return;
    const delta = {ArrowRight:1, ArrowLeft:-1, ArrowUp:1, ArrowDown:-1}[event.key];
    const jump = { Home:0, End:nodes.length-1, PageUp:Math.min(i+6,nodes.length-1), PageDown:Math.max(i-6,0) };
    if (!delta && jump[event.key] === undefined) return;
    event.preventDefault();
    const target = nodes[jump[event.key] ?? (i+delta+nodes.length)%nodes.length];
    target.focus({ preventScroll:true });
    const y=target.offsetTop-world.scrollTop;
    if (!delta || y<34 || y>world.clientHeight-81) reveal(target);
  });
  return open;
}

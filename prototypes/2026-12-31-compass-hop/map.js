export const starRow = n => '★'.repeat(n) + '☆'.repeat(3-n);

// Each band carries one region. On phones fold the six stops into two
// rows so the labels and reachable touch areas stay comfortably separated.
const wide = [[8,57],[24,21],[41,53],[58,24],[75,57],[92,23]];
const tall = [[17,71],[48,65],[82,71],[83,20],[51,24],[17,15]];
const landmarks = [
  // drawing, size, x/y within the corresponding artwork
  ['beacon',16,72,74], ['islet',20,16,73], ['boat',10,34,93],
  ['islet',14,62,94], ['vent',23,27,40], ['vent',13,72,62],
  ['cloud',24,97,31], ['cloud',21,3,7], ['cloud',15,53,28],
  ['cloud',17,82,12], ['balloon',19,19,9],
  ['iceberg',24,21,75], ['iceberg',14,86,75], ['seal',16,68,92],
  ['temple',24,80,41], ['pillar',14,26,62], ['pillar',15,13,43],
  ['thunder',20,84,10], ['thunder',15,50,29], ['stormEye',18,18,12],
  ['mill',21,4,22], ['clock',18,68,19], ['mill',15,95,82]
];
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
  const art = landmarks.map(([name, size]) => {
    const icon = svg('svg'), use = svg('use');
    icon.setAttribute('viewBox', '0 0 120 120');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('class', 'landmark');
    icon.style.width = 'min(' + size*2/7 + 'cqh,' + size + 'cqw)';
    use.setAttribute('href', './art.svg#' + name);
    icon.append(use);
    atlas.append(icon);
    return icon;
  });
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
      const [x,y] = (vertical ? tall : wide)[i%6];
      return [!vertical && region%2 ? 100-x : x, ((6-region)*100+y)/7];
    });
    landmarks.forEach(([, ,u,v], i) => {
      const start = i<11 ? 400 : i<20 ? 100 : 0;
      const size = i<20 ? 3 : 1;
      position(art[i],[u, (start + size*v)/7]);
    });
    nodes.forEach((node,i) => {
      position(node, coords[i]);
      if (!i) return;
      const [x,y] = coords[i-1], [u,v] = coords[i];
      const bend = Math.abs(x-u)<5 ? (x<50 ? -9 : 9) : 0;
      const mid = (y+v)/2 + (bend ? 0 : i%2 ? 1.7 : -1.7);
      const d = 'M'+x+' '+y+' Q'+((x+u)/2+bend)+' '+mid+' '+u+' '+v;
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
        (done ? ', cleared, best '+best[i]+' hops, '+records[i].stars+' of 3 stars' : ', '+courses[i].length+' metres')+
        (records[i].perfects === null ? '' : ', best '+records[i].perfects+' perfects, streak '+records[i].streak));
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

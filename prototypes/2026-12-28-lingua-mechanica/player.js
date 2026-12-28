const main = document.querySelector('main');
const terminal = document.querySelector('#terminal');
const measure = document.querySelector('#measure');
const actions = document.querySelector('#actions');
const tools = document.querySelector('#tools');
const hint = document.querySelector('#hint');
const status = document.querySelector('#status');
const archive = document.querySelector('nav a');
const decoder = new TextDecoder();
let game, columns, rows, last;
let previous = [];
let buttons = [];
const joints = document.querySelector('#joints');
let elbows = [];
let layout = '';

// Copy audio out of Wasm during the call. A replay replaces just the speech,
// leaving room for the machinery to run at the same time.
const Audio = window.AudioContext || window.webkitAudioContext;
let audio;
const channels = [null, null];

function unlock() {
  if (!Audio || audio === null) return;
  try {
    audio ??= new Audio();
    if (audio.state !== 'running') audio.resume().catch(audioFailed);
  } catch {
    audioFailed();
  }
}

function audioFailed() {
  stop();
  game.audio_failed();
  audio = null;
}

function play(channel, pointer, length, rate) {
  if (!audio) return;
  const sound = audio.createBuffer(1, length, rate);
  sound.copyToChannel(new Float32Array(game.memory.buffer, pointer, length), 0);
  channels[channel]?.stop();
  const source = audio.createBufferSource();
  source.buffer = sound;
  source.connect(audio.destination);
  source.start();
  channels[channel] = source;
}

function stop() {
  for (const source of channels) source?.stop();
  channels.fill(null);
}

function resize() {
  // Measure the actual monospace font, including browser zoom and fallback.
  const style = getComputedStyle(document.body);
  const width = document.documentElement.clientWidth - 2 * parseFloat(style.paddingLeft);
  const height = window.innerHeight;
  // Reserve both rows of the release decision, or four on a narrow phone.
  const available = height - (height <= 540 ? 150 : width < 500 ? 310 : 220);
  measure.style.fontSize = '100px';
  const aspect = measure.getBoundingClientRect().width / 10000;
  const size = Math.min(width / (60 * aspect), Math.max(12, Math.min(20, available / 28)));
  terminal.style.fontSize = measure.style.fontSize = size + 'px';
  const metric = measure.getBoundingClientRect();
  const cell = metric.width / 100;
  columns = Math.max(60, Math.min(96, Math.floor(width / cell)));
  rows = Math.max(16, Math.min(30, Math.floor(available / metric.height)));
  main.style.setProperty('--width', Math.ceil(columns * cell) + 'px');
  previous = [];
}

function color(rgb) {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}

// Each cell carries a code point, foreground (with bold bit), and background.
// Keep unchanged rows in place as the moving lights and traces update.
function paint(pointer, width, height) {
  const pixels = new Uint32Array(game.memory.buffer, pointer, width * height * 3);
  if (terminal.childElementCount !== height) {
    terminal.replaceChildren(...Array.from({length: height}, () => document.createElement('span')));
    previous = [];
  }
  for (let y = 0; y < height; ++y) {
    const line = pixels.subarray(y * width * 3, (y + 1) * width * 3);
    if (previous[y] && line.every((v, i) => v === previous[y][i])) continue;
    previous[y] = line.slice();
    const runs = [];
    for (let i = 0; i < line.length;) {
      const start = i;
      const fg = line[i + 1], bg = line[i + 2];
      let text = '';
      do {
        text += String.fromCodePoint(line[i]);
        i += 3;
      } while (line[i + 1] === fg && line[i + 2] === bg);
      const run = document.createElement('span');
      run.style.width = ((i - start) / 3) + 'ch';
      run.style.color = color(fg);
      run.style.background = color(bg);
      if (fg >>> 24) run.style.fontWeight = 'bold';
      run.textContent = text;
      runs.push(run);
    }
    terminal.children[y].replaceChildren(...runs);
  }
}

function joint(number, x, y, orientation) {
  elbows.push({number, x, y, orientation});
}

function button(code, pointer, length, selected, tool) {
  const label = decoder.decode(new Uint8Array(game.memory.buffer, pointer, length));
  buttons.push({code, label, selected, tool});
}

function controls(paused) {
  const next = JSON.stringify([buttons, paused, elbows, columns, rows]);
  if (layout === next) return;
  layout = next;
  const focus = document.activeElement.dataset.code;
  joints.replaceChildren();
  for (const {number, x, y, orientation} of elbows) {
    const element = document.createElement('button');
    const ports = ['up and right', 'down and right', 'down and left', 'up and left'];
    element.setAttribute('aria-label', 'Turn elbow ' + number + ', pointing ' + ports[orientation]);
    element.dataset.code = 48 + number;
    element.style.left = ((x - 4) * 100 / columns) + '%';
    element.style.top = ((y - 1) * 100 / rows) + '%';
    element.style.width = (900 / columns) + '%';
    element.style.height = (300 / rows) + '%';
    joints.append(element);
    if (element.dataset.code === focus) element.focus({preventScroll: true});
  }
  actions.replaceChildren();
  tools.replaceChildren();
  for (const {code, label, selected, tool} of buttons) {
    const element = document.createElement('button');
    element.disabled = !code;
    element.dataset.code = code;
    element.classList.toggle('selected', !!selected);
    if (code) {
      const key = document.createElement('kbd');
      key.setAttribute('aria-hidden', 'true');
      key.textContent = ({10: 'Enter', 32: 'Space'})[code] || String.fromCodePoint(code).toUpperCase();
      element.append(key);
    }
    element.append(label);
    (tool ? tools : actions).append(element);
    if (String(code) === focus) element.focus({preventScroll: true});
  }
  hint.textContent = elbows.length ? 'Tap an elbow to turn it clockwise, or press 1–4. Follow the flow from the left.' :
    paused ? 'Paused until you act' :
    actions.childElementCount > 1 ? '← →  Select    ·    Enter  Act' : '';
}

function draw(elapsed) {
  buttons = [];
  elbows = [];
  const paused = game.frame(elapsed, columns + 4, rows + 6);
  controls(paused);
}

function animate() {
  if (!document.hidden) {
    const now = Math.round(performance.now());
    if (now - last >= 40) {
      draw(now - last);
      last = now;
    }
  }
  requestAnimationFrame(animate);
}

function input(code, forward, vertical) {
  unlock();
  const now = Math.round(performance.now());
  draw(now - last);
  last = now;
  if (forward !== undefined) {
    document.activeElement.blur();
    game.select(forward, vertical);
  } else if (game.command(code)) {
    location.assign(archive.href);
    return;
  }
  draw(0);
}

function keydown(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
  const key = event.key;
  if (event.target.matches('a, button') && (key === 'Enter' || key === ' ')) {
    if (event.repeat) event.preventDefault();
    return;
  }
  const arrow = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].indexOf(key);
  const code = ({Enter: 10, Escape: 27})[key] ||
    (key.length === 1 && /[a-z1-4? ]/i.test(key) ? key.toLowerCase().codePointAt(0) : 0);
  if (!code && arrow < 0) return;
  event.preventDefault();
  if (!event.repeat) input(code, arrow < 0 ? undefined : arrow >= 2, key === 'ArrowUp' || key === 'ArrowDown');
}

async function start() {
  const response = await fetch('game.wasm' + new URL(import.meta.url).search);
  if (!response.ok) throw Error('Game download failed (' + response.status + ')');
  const host = {paint, joint, button, play, stop, has_audio: () => !!Audio};
  const {instance} = await WebAssembly.instantiate(await response.arrayBuffer(), {host});
  game = instance.exports;
  resize();
  draw(0);
  status.hidden = true;
  main.addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (event.detail) target.blur();
    input(Number(target.dataset.code));
  });
  window.addEventListener('keydown', keydown);
  window.addEventListener('resize', () => { resize(); draw(0); });
  document.addEventListener('visibilitychange', () => {
    last = Math.round(performance.now());
    if (document.hidden) audio?.suspend().catch(audioFailed);
    else if (audio) unlock();
  });
  last = Math.round(performance.now());
  requestAnimationFrame(animate);
}

start().catch(error => {
  console.error(error);
  status.hidden = false;
  status.textContent = 'The station couldn’t load. Check your connection and reload in a browser with WebAssembly enabled.';
});

// Short, original mechanical sounds. One mono buffer per gesture, generated
// on first use. Fast retries release the preceding tail instead of stacking.
const toggle = document.querySelector('#sound');
const music = document.querySelector('#music');
const effects = document.querySelector('#effects');
const key = 'compass-hop:muted', mixKey = 'compass-hop:mix';
// Two independent bits. Keep the last audible pair separate from master mute.
const MUSIC = 1, EFFECTS = 2;
const MUSIC_GAIN = .30;
const clips = new Map();
let context, output, musicLevel, voice, pendingMusic;
let loading = false, musicStarted = false, loads = 0, activated = false;
let explicitSound = false, ownsPlayback = false;
let mix = MUSIC | EFFECTS, muted = false;
try {
  muted = localStorage.getItem(key) === '1';
  const saved = Number(localStorage.getItem(mixKey));
  if ([MUSIC, EFFECTS, MUSIC | EFFECTS].includes(saved)) mix = saved;
} catch { /* storage optional */ }
const activeMix = () => muted ? 0 : mix;
const enabled = channel => Boolean(activeMix() & channel);

// Only a trusted gesture can unlock the first sound. Changing screens and
// retrying a crossing share the same context and the same musical playhead.
for (const type of ['click', 'pointerdown', 'keydown']) {
  window.addEventListener(type, event => { if (event.isTrusted) activated = true; }, true);
}

function canPlayMusic() {
  return enabled(MUSIC) && !document.hidden && context.state === 'running';
}

async function startMusic(allowRetry = false) {
  if (musicStarted || loading || !canPlayMusic()) return;
  // A transient fetch/decode failure gets one retry on a later game action.
  if (!pendingMusic && loads && (!allowRetry || loads >= 2)) return;
  loading = true;
  try {
    if (!pendingMusic) {
      loads++;
      const url = new URL('./quarter-turn.mp3', import.meta.url);
      const response = await fetch(url, { mode:'same-origin' });
      if (!response.ok) return;
      pendingMusic = await context.decodeAudioData(await response.arrayBuffer());
    }
    // A mute or tab change during the download defers playback until visible.
    if (!pendingMusic || !canPlayMusic()) return;
    const loop = context.createBufferSource();
    loop.buffer = pendingMusic;
    loop.loop = true; // Use the full decoded buffer, including at resampled rates.
    loop.connect(musicLevel);
    loop.start();
    musicStarted = true;
    pendingMusic = null;
  } catch { /* Effects remain available without the soundtrack. */ }
  finally { loading = false; }
}

// Web Audio can follow the iPhone silent switch. Leave normal Play alone.
// Request media output only after the player explicitly turns sound back on.
function playback(active) {
  if (!explicitSound) return;
  try {
    const session = navigator.audioSession;
    if (active && session?.type === 'auto') {
      session.type = 'playback';
      ownsPlayback = true;
    } else if (!active && ownsPlayback) {
      if (session?.type === 'playback') session.type = 'auto';
      ownsPlayback = false;
    }
  } catch { /* Audio session selection is optional, including in embeds. */ }
}

function resume() {
  // iOS can leave the context interrupted after an app switch. Queue both
  // calls inside the gesture, without waiting for a pending suspend promise.
  if (context.state === 'interrupted') context.suspend().catch(() => {});
  context.resume().catch(() => {});
}

function unlock() {
  if (!activated || muted || document.hidden) return false;
  if (!context) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    const audio = new Audio({ latencyHint:'interactive' });
    output = audio.createGain();
    musicLevel = audio.createGain();
    musicLevel.gain.value = enabled(MUSIC) ? MUSIC_GAIN : 0;
    musicLevel.connect(output).connect(audio.destination);
    context = audio;
    context.addEventListener('statechange', () => startMusic());
    playback(true);
  }
  if (context.state !== 'running') resume();
  startMusic(true);
  return true;
}

function make(kind, accent) {
  const rate = context.sampleRate;
  const fail = kind.startsWith('miss') || kind.startsWith('rim');
  const duration = fail ? .54 : kind === 'spring' ? .26 : kind === 'clear' ? .5 : kind === 'perfect' ? .21 : .15;
  const buffer = context.createBuffer(1, Math.ceil(rate*duration), rate);
  const data = buffer.getChannelData(0);

  // Linear pitch sweep or a band of filtered grit, with a short soft attack.
  function layer(delay, length, level, start, end, grit = false) {
    let phase = 0, low = 0;
    const offset = Math.floor(rate*delay);
    for (let n = 0; n < rate*length && n+offset < data.length; n++) {
      const t = n/rate, u = t/length;
      const f = start + (end-start)*u;
      let v;
      if (grit) {
        low += (Math.random()*2 - 1 - low) * Math.min(1, 6*f/rate);
        v = low;
      } else {
        phase += 2*Math.PI*f/rate;
        v = Math.sin(phase);
      }
      data[n+offset] += v * level * Math.min(1,t*650) * (1-u)**3;
    }
  }
  if (kind === 'spring') {
    // Compress with a short heel click, then release into a damped twang.
    // A single buffer shares the normal effects mute, limiter and release.
    layer(0,.026,.15,4700,1500,true);
    layer(0,.086,.23,300,76);
    if (accent) layer(.012,.11,.11,1700,1380);
    let phase = 0;
    for (let i = Math.floor(rate*.05); i < data.length; i++) {
      const t = i/rate-.05;
      const hz = 385 - 240*Math.cos(48*t)*Math.exp(-12*t);
      phase += 2*Math.PI*hz/rate;
      const envelope = Math.min(1,Math.max(0,t*90))*(1-t/.21)**2;
      data[i] += envelope*(.205*Math.sin(phase) + .056*Math.sin(2.65*phase));
    }
  } else if (fail) {
    // A rim scrape precedes the fall. Water pops, lava spits, clouds hiss.
    if (kind.startsWith('rim')) {
      layer(0, .105, .24, 1400, 270);
      layer(.012, .12, .33, 5800, 950, true);
    }
    layer(.025, .29, .23, 335, 52);
    if (kind.endsWith('0')) {
      layer(.04, .38, .43, 1800, 4900, true);
      for (let i=0; i<7; i++) layer(.065+i*.05, .11, .13, 310+i*69, 660+i*151);
    } else if (kind.endsWith('1')) {
      layer(.03, .51, .27, 7400, 3700, true);
      for (let i=0; i<9; i++) layer(.047+i*i*.0055, .045, .21, 2000, 650, true);
    } else if (kind.endsWith('3')) {
      layer(0, .09, .34, 7900, 2700, true);
      layer(.035, .21, .14, 2630, 1140);
      layer(.085, .31, .25, 1200, 3700, true);
    } else if (kind.endsWith('4')) {
      for (let i=0; i<4; i++) layer(.04+i*.08, .19, .32-i*.045, 1750, 180, true);
      layer(.05, .29, .22, 132, 65);
    } else if (kind.endsWith('5')) {
      layer(.015, .19, .3, 3400, 110);
      layer(.025, .38, .43, 8600, 720, true);
    } else {
      layer(.04, .49, .4, 3100, 180, true);
      layer(.09, .43, .12, 1150, 100);
    }
  } else {
    // Latch, weighted heel, then the lighter second joint.
    layer(0, .032, .32, 5400, 1600, true);
    layer(0, .044, .16, 1480, 740);
    if (kind === 'select' || kind === 'retry') {
      layer(.013, .12, .16, 400, kind === 'retry' ? 1320 : 635);
    } else {
      layer(0, .14, .27, 225, 58);
      layer(.024, .056, .18, 670, 310);
      if (kind === 'edge') {
        layer(.034, .1, .35, 3900, 940, true);
        layer(.045, .08, .13, 1010, 485);
      }
      if (kind === 'perfect' || kind === 'charge' || kind === 'clear') {
        layer(.012, .19, .15, 1100, 1080);
        layer(.012, .115, .064, 2240, 2150);
        if (accent) {
          // Brighter, inharmonic metal over the same latch, all in one hit.
          layer(.004, .061, .024*accent, 4180, 3510, true);
          layer(.009, .087 + .02*accent, .021*accent, 2860, 2800);
        }
        if (kind === 'clear') {
          layer(.09, .31, .16, 1420, 1430);
          layer(.17, .32, .13, 1820, 1840);
        }
      }
    }
  }
  for (let i=0; i<data.length; i++) data[i] = .48*Math.tanh(data[i]*1.48);
  return buffer;
}

function release() {
  if (!voice) return;
  const { source, level } = voice;
  const now = context.currentTime;
  level.gain.linearRampToValueAtTime(0, now+.008);
  source.stop(now+.009);
  voice = null;
}

export function play(kind, streak = 0) {
  try {
    if (!kind || !unlock() || !enabled(EFFECTS)) return;
    release();
    const accent = kind === 'spring' ? Number(streak > 0) : kind === 'charge' ? streak : kind === 'perfect' ? Math.min(5, Math.max(0, streak-1)) : 0;
    const clip = accent ? kind + accent : kind;
    if (!clips.has(clip)) clips.set(clip, make(kind, accent));
    const source = context.createBufferSource(), level = context.createGain();
    voice = { source, level };
    source.buffer = clips.get(clip);
    source.playbackRate.value = accent ? 1 + accent*.055 : .968 + Math.random()*.064;
    source.connect(level).connect(output);
    source.onended = () => {
      level.disconnect();
      if (voice?.source === source) voice = null;
    };
    source.start();
  } catch { /* A browser without audio can still play. */ }
}

function pause() {
  if (!context) return;
  output.gain.cancelScheduledValues(context.currentTime);
  output.gain.value = 0;
  voice?.level.disconnect();
  release();
  context.suspend().catch(() => {});
  playback(false);
}

function sync() {
  toggle.setAttribute('aria-pressed', String(!muted));
  music.setAttribute('aria-checked', String(enabled(MUSIC)));
  effects.setAttribute('aria-checked', String(enabled(EFFECTS)));
  if (!context) return;
  if (muted || document.hidden) return pause();
  if (!enabled(EFFECTS)) release();
  playback(true);
  const now = context.currentTime;
  musicLevel.gain.setTargetAtTime(enabled(MUSIC) ? MUSIC_GAIN : 0, now, .008);
  output.gain.setTargetAtTime(1, now, .004);
  resume();
  startMusic();
}

// The speaker and M restore the last nonempty mix. While globally muted,
// turning on one switch enables only that channel.
function setMix(next) {
  const previous = activeMix();
  if (next & ~previous) explicitSound = true;
  muted = !next;
  if (next) mix = next;
  try {
    localStorage.setItem(key, muted ? '1' : '0');
    localStorage.setItem(mixKey, String(mix));
  } catch { /* session only */ }
  sync();
  if (next & ~previous) play('select');
}

export function toggleSound() { setMix(muted ? mix : 0); }
music.addEventListener('click', () => setMix(activeMix() ^ MUSIC));
effects.addEventListener('click', () => setMix(activeMix() ^ EFFECTS));
toggle.addEventListener('click', toggleSound);
sync();
document.addEventListener('visibilitychange', sync);
window.addEventListener('pagehide', pause);
window.addEventListener('pageshow', sync);
// Touch activation can arrive after the hop's pointerdown, even if the
// browser suppressed its subsequent click. Keep the same graph and loop.
function onRelease(event) {
  if (!event.isTrusted || muted || document.hidden || !context) return;
  if (context.state === 'suspended' || context.state === 'interrupted') resume();
}
window.addEventListener('pointerup', onRelease, true);
window.addEventListener('touchend', onRelease, { capture:true, passive:true });

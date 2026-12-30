// Prepare the graph before the first tap. Only connect on a player gesture.
const Audio = window.AudioContext || window.webkitAudioContext;
let audio, output, noise, enabled = false, connected = false, lastWall = -1;
let pendingMusic, snapbackGain, redlineGain, tension = 0;
let musicBus, effectsBus, musicVolume = 1, effectsVolume = 1, paused = true;
const inactive = () => paused || document.hidden;

export function setVolumes(music, effects) {
  musicVolume = Math.max(0, Math.min(1, music));
  effectsVolume = Math.max(0, Math.min(1, effects));
  if (musicBus && effectsBus) {
    musicBus.gain.setTargetAtTime(musicVolume, audio.currentTime, .015);
    effectsBus.gain.setTargetAtTime(effectsVolume, audio.currentTime, .015);
  }
}

// Pause the two synchronized loops together, including a pending unlock.
export function pauseAudio(value) {
  paused = value;
  if (!enabled) return;
  output.gain.setTargetAtTime(inactive() ? 0 : 1, audio.currentTime, .005);
  if (inactive()) audio.suspend().catch(() => {});
}

// The two mixes share drums. Compensate for their measured correlation
// so the kick stays at a similar level as the lead and bass crossfade.
function mixMusic(smooth) {
  const x = redlineGain ? tension : 0;
  const level = .3 / Math.sqrt(1 - .6 * x * (1 - x));
  const now = audio.currentTime;
  const tau = redlineGain && redlineGain.value > level * x ? .32 : .14;
  function set(param, value) {
    if (smooth) param.setTargetAtTime(value, now, tau);
    else param.value = value;
  }
  set(snapbackGain, level * (1 - x));
  if (redlineGain) set(redlineGain, level * x);
}

// Pass the game clock in seconds, including bonuses and round resets.
// Quantize only the target, then let Web Audio smooth between changes.
export function setMusicTension(remaining) {
  if (!Number.isFinite(remaining)) return;
  const next = Math.round(Math.max(0, Math.min(1, (12 - remaining) / 7.5)) * 128) / 128;
  if (tension === next) return;
  tension = next;
  if (redlineGain) mixMusic(true);
}

// Consume the sources once. Every tap, retry and unmute keeps the same
// playhead, even if decoding finishes after the first gesture.
function startMusic() {
  if (!pendingMusic || !connected || !enabled || inactive() || audio.state !== 'running') return;
  const when = audio.currentTime + .03;
  for (const source of pendingMusic) source.start(when, 0);
  pendingMusic = null;
}

async function loadTrack(path, signal) {
  try {
    const response = await fetch(new URL(path, import.meta.url), { mode: 'same-origin', signal });
    if (response.ok) return await audio.decodeAudioData(await response.arrayBuffer());
  } catch {
    // A missing or unsupported track must leave the synthesized effects usable.
  }
}

async function loadMusic() {
  const optional = new AbortController();
  const normal = loadTrack('./snapback.mp3');
  const urgent = loadTrack('./redline.mp3', optional.signal);
  const base = await normal;
  if (!base) {
    optional.abort();
    return;
  }
  // Don't strand Snapback behind a stalled download of the companion cue.
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(resolve, 2500); });
  const alt = await Promise.race([urgent, timeout]);
  clearTimeout(timer);
  if (!alt) optional.abort();

  // A cached 40-second Snapback can still play alone. Both extended
  // buffers must use the same end, including any one-frame resampling trim.
  const match = alt && Math.abs(alt.length - base.length) <= 1;
  const end = Math.min(80, base.duration, match ? alt.duration : Infinity);
  pendingMusic = [];
  function prepare(buffer) {
    const gain = audio.createGain();
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopEnd = end;
    source.connect(gain).connect(musicBus);
    pendingMusic.push(source);
    return gain.gain;
  }
  snapbackGain = prepare(base);
  if (match) redlineGain = prepare(alt);
  mixMusic(false);
  startMusic();
}

export function unlock() {
  if (!enabled || inactive()) return;
  if (!connected) {
    output.connect(audio.destination);
    connected = true;
  }
  if (audio.state !== 'running') audio.resume().then(() => {
    if (inactive()) audio.suspend().catch(() => {});
    else startMusic();
  }).catch(() => {});
  else startMusic();
}

export function enableSounds() {
  if (!Audio || audio) return;
  try {
    audio = new Audio({ latencyHint: 'interactive' });
    if (audio.state === 'running') audio.suspend().catch(() => {});
    output = audio.createGain();
    musicBus = audio.createGain();
    effectsBus = audio.createGain();
    musicBus.gain.value = musicVolume;
    effectsBus.gain.value = effectsVolume;
    musicBus.connect(output);
    effectsBus.connect(output);
    noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .2), audio.sampleRate);
    const data = noise.getChannelData(0);
    // Fixed noise source keeps cosmetic variation separate from star placement.
    let seed = 391;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      data[i] = seed / 2147483648 - 1;
    }
  } catch {
    return;
  }
  enabled = true;
  loadMusic();
}

export function play(kind, position = .5, strength = 1) {
  if (!enabled || !connected || inactive() || effectsVolume === 0) return;
  if (audio.state !== 'running' && kind !== 'boost' && kind !== 'draw') return;
  const now = audio.currentTime;
  if (kind === 'wall') {
    if (now - lastWall < .065) return;
    lastWall = now;
  }
  const bus = audio.createStereoPanner?.() ?? effectsBus;
  if (bus !== effectsBus) {
    bus.pan.value = (position - .5) * 1.1;
    bus.connect(effectsBus);
  }
  function layer(wave, from, to, length, volume, delay = 0) {
    const start = now + delay;
    const gain = audio.createGain();
    const hiss = wave === 'noise';
    const source = hiss ? audio.createBufferSource() : audio.createOscillator();
    const tone = hiss ? audio.createBiquadFilter() : source;
    if (hiss) {
      source.buffer = noise;
      source.connect(tone);
      tone.type = 'bandpass';
    } else source.type = wave;
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length * .42);
    tone.connect(gain).connect(bus);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + .003);
    gain.gain.exponentialRampToValueAtTime(volume * .006, start + length);
    gain.gain.linearRampToValueAtTime(0, start + length + .006);
    source.start(start);
    source.stop(start + length + .007);
  }

  if (kind === 'wall') {
    layer('sine', 380 + strength * 160, 154, .106, .07 + strength * .05);
    layer('noise', 2650, 860, .047, .065);
  } else if (kind === 'draw') {
    layer('noise', 750, 3900, .125, .13);
    layer('sine', 340, 770, .103, .065);
  } else if (kind === 'line' || kind === 'surge') {
    layer('sine', 320, 92, .18, .26);
    layer('triangle', 490 + strength * 90, 1020 + strength * 370, .21, .17);
    layer('noise', 4200, 900, .08, .15);
    if (kind === 'surge') layer('sine', 590, 1950, .245, .13, .026);
  } else if (kind === 'boost') {
    layer('sine', 115, 460, .285, .222);
    layer('noise', 440, 4200, .194, .28);
    layer('triangle', 245, 1300, .29, .086, .047);
  } else if (kind === 'star') {
    layer('sine', 510, 985, .1, .21);
    layer('sine', 1450, 1490, .36, .17, .034);
    layer('sine', 2420, 2470, .28, .068, .072);
    layer('noise', 4500, 7200, .14, .075);
  } else if (kind === 'hazard') {
    layer('sawtooth', 233, 68, .32, .136);
    layer('sine', 195, 51, .38, .32);
    layer('noise', 2600, 320, .18, .23);
  } else if (kind === 'finish') {
    layer('triangle', 450, 130, .56, .19);
    layer('sine', 234, 66, .52, .22, .09);
  }
}

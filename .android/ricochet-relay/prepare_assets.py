#!/usr/bin/env python3
"""Generate Android-only assets from the shipped web game, without editing it.
Anchor checks deliberately fail if shared game changes need integration.
"""
from pathlib import Path
import shutil
import sys
SHELL = Path(__file__).with_name("shell")

def once(text: str, before: str, after: str) -> str:
    if text.count(before) != 1:
        raise RuntimeError(f"Android adapter anchor no longer unique: {before!r}")
    return text.replace(before, after, 1)

def shell(name):
    return (SHELL / name).read_text(encoding="utf-8-sig")

def package_html(text: str) -> str:
    text = once(text, "  </style>", shell("menu.css") + '''    #cue #app-pause svg { display: block !important; }
    #cue:has(#alternate:not([hidden])) { gap: .65em; }
  </style>''')
    text = once(text, "<main>", "<main hidden>")
    text = once(text, '<button id="alternate" type="button" hidden>Daily run</button>',
                '''<button id="alternate" type="button" hidden>Daily run</button>
      <button id="app-pause" type="button" aria-label="Pause" title="Pause">
        <svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><rect x="5" y="3" width="3.4" height="14" rx="1"/><rect x="11.6" y="3" width="3.4" height="14" rx="1"/></svg>
      </button>''')
    text = once(text, '<button type="button" id="copy" aria-live="polite">Copy run summary</button>',
                '''<div class="result-actions">
          <button type="button" id="copy" aria-live="polite">Copy run summary</button>
          <button type="button" id="result-menu">Menu</button>
        </div>''')
    return once(text, '  <script type="module" src="game.js"></script>',
                shell("menu.html") + '\n  <script type="module" src="game.js"></script>')

def package_game(text: str) -> str:
    text = once(text, "import { enableSounds, unlock, play, setMusicTension }",
                "import { enableSounds, unlock, play, setMusicTension, setAppVolumes }")
    text = once(text, "let frameId, runs = 0;", '''let frameId, runs = 0;
let appInPlay = false, appNeedsResume = false, appPaused = true;
let appSeenInterruption = Number(window.__ricochetAppInterruption || 0);
window.__ricochetInPlay = false;
window.__ricochetGameplayPaused = true;''')
    text = once(text, "const touchCue = variant ? 'Tap to boost · Drag to redirect' : cue.textContent;",
                "const touchCue = variant ? 'Tap: boost · Drag: draw' : cue.textContent;")
    text = once(text, "const quiet = matchMedia('(prefers-reduced-motion: reduce)');",
                '''const systemQuiet = matchMedia('(prefers-reduced-motion: reduce)');
let appReducedMotion = false;
const quiet = { get matches() { return appReducedMotion || systemQuiet.matches; } };''')
    text = once(text, "Tap the title or press M to mute.", "Music and sound effects can be adjusted in Settings.")
    text = once(text, "  lastFrame = null;\n  frameId = requestAnimationFrame(frame);",
                "  lastFrame = null;\n  if (!appPaused) frameId = requestAnimationFrame(frame);")
    text = once(text, "function frame(now) {", "function frame(now) {\n  if (appPaused) return;")
    text = once(text, "  if (e.button !== 0 || drag || remaining <= 0) return;",
                "  if (appPaused || e.button !== 0 || drag || remaining <= 0) return;")
    text = once(text, "  if (!survival || alternate.hidden) return;",
                "  if (appPaused || !survival || alternate.hidden) return;")
    text = once(text, "  if (e.target === alternate || e.altKey || e.ctrlKey || e.metaKey || drag || remaining <= 0) return;",
                "  if (appPaused || e.target === alternate || e.altKey || e.ctrlKey || e.metaKey || drag || remaining <= 0) return;")
    text = once(text, "retry.onclick = e => {\n  reset();",
                "retry.onclick = e => {\n  if (appPaused) return;\n  reset();")
    text = once(text, "document.addEventListener('visibilitychange', () => { lastFrame = drag = null; });",
                '''// Freeze the actual simulation for both explicit pause and app interruption.
function syncAppPause() {
  const generation = Number(window.__ricochetAppInterruption || 0);
  const interrupted = generation !== appSeenInterruption;
  appSeenInterruption = generation;
  const inactive = Boolean(window.__ricochetAppPaused || document.hidden);
  if (appInPlay && (inactive || interrupted)) appNeedsResume = true;
  const next = !appInPlay || appNeedsResume || inactive;
  window.__ricochetGameplayPaused = next;
  appPausedScreen.hidden = !(appInPlay && appNeedsResume);
  main.inert = appInPlay && appNeedsResume;
  lastFrame = drag = null;
  if (next !== appPaused) {
    appPaused = next;
    cancelAnimationFrame(frameId);
    if (!appPaused && remaining > 0) frameId = requestAnimationFrame(frame);
  }
  window.dispatchEvent(new Event('ricochet-app-audio-state'));
}
document.addEventListener('visibilitychange', syncAppPause);
window.addEventListener('ricochet-app-lifecycle', syncAppPause);''')
    return once(text, "fit();\nreset();\nnew ResizeObserver(fit).observe(main);", shell("menu.js"))

def package_sound(text: str) -> str:
    if text.count("document.hidden") != 5:
        raise RuntimeError("Android audio lifecycle adapter needs review")
    text = text.replace("document.hidden", "appPaused()")
    text = once(text, "const Audio = window.AudioContext || window.webkitAudioContext;",
                '''const Audio = window.AudioContext || window.webkitAudioContext;
const appPaused = () => Boolean(!window.__ricochetInPlay || window.__ricochetGameplayPaused
  || window.__ricochetAppPaused || document.hidden);
let musicBus, effectsBus, musicVolume = 1, effectsVolume = 1;
export function setAppVolumes(music, effects) {
  musicVolume = Math.max(0, Math.min(1, music));
  effectsVolume = Math.max(0, Math.min(1, effects));
  if (audio && musicBus && effectsBus) {
    musicBus.gain.setTargetAtTime(musicVolume, audio.currentTime, .015);
    effectsBus.gain.setTargetAtTime(effectsVolume, audio.currentTime, .015);
  }
}''')
    text = once(text, "source.connect(gain).connect(output);", "source.connect(gain).connect(musicBus);")
    text = once(text, "    output = audio.createGain();",
                '''    output = audio.createGain();
    musicBus = audio.createGain();
    effectsBus = audio.createGain();
    musicBus.gain.value = musicVolume;
    effectsBus.gain.value = effectsVolume;
    musicBus.connect(output);
    effectsBus.connect(output);''')
    text = once(text, '''    logo.title = enabled ? 'Mute sounds (M)' : 'Enable sounds (M)';
    logo.style.opacity = enabled ? '' : '.65';
''', "")
    text = once(text, '''  function toggle() {
    enabled = !enabled;
    syncOutput();
    if (enabled) unlock();
  }
''', "")
    text = once(text, '''  logo.style.cursor = 'pointer';
  logo.onclick = toggle;
  window.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'm' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) toggle();
  });
  document.addEventListener('visibilitychange', () => {
    syncOutput();
    if (!connected) return;
    if (appPaused()) audio.suspend().catch(() => {});
    else if (enabled) audio.resume().then(startMusic).catch(() => {});
  });''',
                '''  function syncLifecycle() {
    syncOutput();
    if (!connected) return;
    if (appPaused()) audio.suspend().catch(() => {});
    else if (enabled) audio.resume().then(() => {
      if (appPaused()) audio.suspend().catch(() => {});
      else startMusic();
    }).catch(() => {});
  }
  document.addEventListener('visibilitychange', syncLifecycle);
  window.addEventListener('ricochet-app-audio-state', syncLifecycle);''')
    text = once(text, "if (audio.state !== 'running') audio.resume().then(startMusic).catch(() => {});",
                """if (audio.state !== 'running') audio.resume().then(() => {
    if (appPaused()) audio.suspend().catch(() => {});
    else startMusic();
  }).catch(() => {});""")
    text = once(text, "  const bus = audio.createStereoPanner?.() ?? output;\n  if (bus !== output) {",
                "  if (effectsVolume === 0) return;\n  const bus = audio.createStereoPanner?.() ?? effectsBus;\n  if (bus !== effectsBus) {")
    return once(text, "    bus.connect(output);", "    bus.connect(effectsBus);")

def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: prepare_assets.py SOURCE_GAME OUTPUT_ASSET_ROOT")
    source, output = map(Path, sys.argv[1:])
    target = output / "game"
    target.mkdir(parents=True, exist_ok=True)
    for name, adapter in (("index.html", package_html), ("game.js", package_game), ("sound.js", package_sound)):
        (target / name).write_text(adapter((source / name).read_text(encoding="utf-8")), encoding="utf-8")
    # Preserve the reviewed module bytes across Git CRLF checkouts.
    (target / "arena.js").write_bytes((source / "arena.js").read_bytes().replace(b"\r\n", b"\n"))
    for name in ("snapback.mp3", "redline.mp3"):
        shutil.copyfile(source / name, target / name)

if __name__ == "__main__":
    main()

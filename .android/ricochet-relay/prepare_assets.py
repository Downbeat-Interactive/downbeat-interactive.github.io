#!/usr/bin/env python3
"""Generate Android-only assets from the shipped web game, without editing it.

Intentional anchor checks fail the build if the underlying game changes enough
to invalidate the narrow lifecycle/menu adapter. Audio bytes are copied verbatim.
"""
from pathlib import Path
import shutil
import sys


def once(text: str, before: str, after: str) -> str:
    if text.count(before) != 1:
        raise RuntimeError(f"Android adapter anchor no longer unique: {before!r}")
    return text.replace(before, after, 1)


def package_html(text: str) -> str:
    text = once(text, '  </style>', '''    #app-menu {
      color: #68ffdf;
      white-space: nowrap;
      text-underline-offset: 3px;
      font-weight: 800;
      position: relative;
    }
    #app-menu::after {
      content: "";
      position: absolute;
      inset: -13px -4px;
    }
    #cue { flex-wrap: wrap; justify-content: center; row-gap: 4px; }
    main:has(#finish:not([hidden])) #cue #app-menu { visibility: visible; }
  </style>''')
    return once(text,
                '<button id="alternate" type="button" hidden>Daily run</button>',
                '''<button id="alternate" type="button" hidden>Daily run</button>
      <a id="app-menu" href="https://appassets.androidplatform.net/game/pause"
         aria-label="Pause and settings">Pause</a>''')


def package_game(text: str) -> str:
    text = once(text,
                "let frameId, runs = 0;",
                "let frameId, runs = 0;\nlet appPaused = Boolean(window.__ricochetAppPaused || document.hidden);")
    text = once(text,
                "const touchCue = variant ? 'Tap to boost · Drag to redirect' : cue.textContent;",
                "const touchCue = variant ? 'Tap: boost · Drag: draw' : cue.textContent;")
    text = once(text, "  lastFrame = null;\n  frameId = requestAnimationFrame(frame);",
                "  lastFrame = null;\n  if (!appPaused) frameId = requestAnimationFrame(frame);")
    text = once(text, "function frame(now) {",
                "function frame(now) {\n  if (appPaused) return;")
    text = once(text, "  if (e.button !== 0 || drag || remaining <= 0) return;",
                "  if (appPaused || e.button !== 0 || drag || remaining <= 0) return;")
    text = once(text, "  if (!survival || alternate.hidden) return;",
                "  if (appPaused || !survival || alternate.hidden) return;")
    text = once(text, "  if (e.target === alternate || e.altKey || e.ctrlKey || e.metaKey || drag || remaining <= 0) return;",
                "  if (appPaused || e.target === alternate || e.altKey || e.ctrlKey || e.metaKey || drag || remaining <= 0) return;")
    text = once(text, "retry.onclick = e => {\n  reset();",
                "retry.onclick = e => {\n  if (appPaused) return;\n  reset();")
    return once(text,
                "document.addEventListener('visibilitychange', () => { lastFrame = drag = null; });",
                '''// Native pause and ordinary visibility loss stop the animation instead of
// charging wall-clock time for a backgrounded or interrupted run. Restart it
// exactly once; reset the frame anchor so the inactive gap never enters dt.
function syncAppPause() {
  const next = Boolean(window.__ricochetAppPaused || document.hidden);
  lastFrame = drag = null;
  if (next === appPaused) return;
  appPaused = next;
  cancelAnimationFrame(frameId);
  if (!appPaused && remaining > 0) frameId = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', syncAppPause);
window.addEventListener('ricochet-app-lifecycle', syncAppPause);''')


def package_sound(text: str) -> str:
    if text.count("document.hidden") != 5:
        raise RuntimeError("Android audio lifecycle adapter needs review")
    text = text.replace("document.hidden", "appPaused()")
    text = once(text,
                "const Audio = window.AudioContext || window.webkitAudioContext;",
                "const Audio = window.AudioContext || window.webkitAudioContext;\n"
                "const appPaused = () => Boolean(window.__ricochetAppPaused || document.hidden);")
    return once(text,
                '''  document.addEventListener('visibilitychange', () => {
    syncOutput();
    if (!connected) return;
    if (appPaused()) audio.suspend().catch(() => {});
    else if (enabled) audio.resume().then(startMusic).catch(() => {});
  });''',
                '''  function syncLifecycle() {
    syncOutput();
    // Never resume an audio graph that has not yet received a player gesture.
    if (!connected) return;
    if (appPaused()) audio.suspend().catch(() => {});
    else if (enabled) audio.resume().then(startMusic).catch(() => {});
  }
  document.addEventListener('visibilitychange', syncLifecycle);
  window.addEventListener('ricochet-app-lifecycle', syncLifecycle);''')


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: prepare_assets.py SOURCE_GAME OUTPUT_ASSET_ROOT")
    source, output = map(Path, sys.argv[1:])
    target = output / "game"
    target.mkdir(parents=True, exist_ok=True)
    for name, adapter in (
        ("index.html", package_html), ("game.js", package_game), ("sound.js", package_sound)
    ):
        (target / name).write_text(adapter((source / name).read_text(encoding="utf-8")),
                                   encoding="utf-8")
    for name in ("snapback.mp3", "redline.mp3"):
        shutil.copyfile(source / name, target / name)


if __name__ == "__main__":
    main()

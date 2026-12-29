# Daily prototypes

Run one command from the repo root with Node 20+. It prepends a dated link to
`prototypes/index.html` and creates a folder named `YYYY-MM-DD-slug` (UTC)
for local games. The archive is plain HTML. Edit its row directly to rename,
reorder, change the destination or remove an entry. Keep published paths stable.

| Build | Example |
| --- | --- |
| JavaScript canvas | `node prototypes/new.mjs js skip "Stone Skip"` |
| Browser TUI | `node prototypes/new.mjs tui vault "Vault"` |
| Unity Web, Godot or any HTML export | `node prototypes/new.mjs web orbit "Orbit"` |
| Native terminal or Unreal build | `node prototypes/new.mjs link ember "Ember" https://example.org/releases/ember "Download · Windows"` |
| Hosted game or Unreal Pixel Streaming | `node prototypes/new.mjs link dusk "Dusk" https://example.org/dusk "Play ↗"` |

- **js / tui** provide a movable square or character. Edit the generated
  `game.js` and controls text. The TUI uses a text grid and keyboard events.
  For a real terminal executable, link to a release with install and run instructions.
- **web** reserves a folder. Copy the entire export into it before committing.
  Check that `index.html` is at its root and assets use relative paths.
  For Unity Web, disable compression or enable Decompression Fallback.
  GitHub Pages cannot set custom compression or cross-origin isolation headers.
  Use a single-threaded build and avoid underscore-prefixed asset paths that
  Jekyll skips. Host builds needing custom headers or large binaries elsewhere.
- **link** takes an HTTPS destination and optional action text. Use a release
  page or itch.io for multiple platforms. Streaming needs its own running server.

Serve the repo root with `python3 -m http.server 8000`. Open
http://localhost:8000/prototypes/ and test the new link and controls.
Commit the archive and finished web files together. Only host trusted code
on the studio domain. No package installation or site build is needed.

## Before publishing

- Name the one thing that might be fun. Take a risk on that idea and build the
  shortest playable loop that tests it. Cut extras until the payoff is clear.
- Open the archive link cold on desktop and phone. Without instructions or
  scrolling, can a new player tell what matters and why? Use scale, contrast
  and space to make one meaningful first action stand out.
- Play the first minute. Show the consequence of that first move, then reveal
  only what helps with the next choice. Compare a quiet screen with a busy one.
  If the next move gets lost in either, simplify and play again.
- Start with a toy. Give the player one action they can vary to change something
  already in motion. Make the result obvious with placeholder art and no music.
- Let players retry immediately. Keep the controls familiar as constraints
  change so players can get better at timing, aim or judgment.
- Watch someone play the rough version. If the core loop isn't fun, redesign
  it or shelve it. Use player feedback to decide what deserves polish.

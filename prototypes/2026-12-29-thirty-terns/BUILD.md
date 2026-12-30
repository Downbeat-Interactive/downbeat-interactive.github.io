# Thirty Terns

Serve the repository root with `python3 -m http.server 8000` and open
[Thirty Terns from the archive](http://localhost:8000/prototypes/).
The page loads the checked-in `terns.wasm` over HTTP. It needs no install.

## Build

Use [Blood v0.0.26](https://github.com/anomalyco/blood/releases/tag/v0.0.26)
(`#9278c48e`, store `#33f2e756`) with its adjacent `std-store`. The verified
Linux x86-64 release archive `blood-0.0.26-linux-x86_64.tar.gz` has SHA-256
`48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6`.
The reference toolchain uses Debian Clang and LLD 19.1.7 (3+b1).
Put those executables on PATH and run from this directory.

```sh
export BLOOD_TOOLCHAIN=local
export BLOOD_CC="$(command -v clang)"
export BLOOD_WASM_LD="$(command -v wasm-ld)"
blood --version
blood check --offline
blood test --offline --engine vm
blood build --offline --target wasm32-unknown-unknown --emit cdylib -o terns.wasm
chmod 644 terns.wasm
sha256sum terns.wasm
```

Expected SHA-256 for this source and toolchain is
`75646ef1accdefbde4dea7b44e530e9d5538befcb24f40a090c0bd8dc04c1081`.
Use the VM for unit tests. The manifest passes `--allow-undefined` to the
WebAssembly linker so the browser can supply the declared imports.

## Reviewer notes

- `flight.blood` defines the routes, local wind, flocking, collision and score.
  A bird resolves exactly once. The last ripple finishes after physics stops.
- `render.blood` draws the courses, weather, birds, strokes and effects.
- `web.blood` owns play, retry, route choice, labels and per-route bests.
- `host.js` loads Wasm, binds Canvas, DOM and storage, fits the viewport
  and forwards browser input and animation frames. `index.html` supplies
  the accessible controls, static route icons and layout.
- With no gusts, expect 12 on Islands, 9 on Narrows and 13 on Crosswind.
  To test a delayed finish, drag back against the flock near the lights.
  Try a lower score after retry and check that the best survives a reload.

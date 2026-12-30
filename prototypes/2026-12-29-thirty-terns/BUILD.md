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
`7e7f0f6a18ab1d968aae3e77bb65e978fa10fcf56832d2494b8eb529b395172c`.
Use the VM for unit tests. The manifest passes `--allow-undefined` to the
WebAssembly linker so the browser can supply the declared imports.

## Reviewer notes

- `flight.blood` defines the routes, local wind, flocking, collision and score.
  A bird resolves exactly once. The last ripple finishes after physics stops.
- `render.blood` draws the courses, weather, birds, strokes and effects.
- `web.blood` owns play, retry, route choice, labels and per-route bests.
- `host.js` loads Wasm, binds Canvas, DOM and storage, fits the viewport
  and forwards browser input and animation frames. `index.html` supplies
  the controls, full-course preview layout and result panel.

## Play checks

Use the arrows to preview a crossing, then choose **Fly**. After a flight,
retry or go directly to the next crossing. During flight the course name
opens its preview. Escape does the same and R retries the current flight.

| Crossing | Steering problem | Landed without gusts |
| --- | --- | ---: |
| 1 · Headland | Nudge the near wing around the cape | 20 |
| 2 · Crosswind | Counter each moving wind band | 13 |
| 3 · Narrows | Funnel opposite edges through two bends | 9 |
| 4 · Needles | Peel off both wings and protect the middle lane | 16 |
| 5 · Islands | Split the flock and bring it back together | 12 |
| 6 · Breakwater | Help the fork wind split the wings, then turn them in separately | 0 |

Aim for 30 on each crossing. Drag against the flock near the lights to
test delayed arrivals. After retrying with a lower score, reload and use
the arrows to check that each best stayed with the correct course.

## Two experiments

The entry still opens Journey at Headland. Select either experiment in
the preview, then Fly. The flight name returns to preview. Each experiment
has its own best score. Neither changes the six Journey crossings.

- **Three Wings** starts with three groups of ten. Try moving the leading
  group left, the left wing right and the right wing left on a portrait
  chart. Wait for the birds to clear the first rocks before turning back.
  Count landings between the lights. There is no deadline.
- **Long Coast** always flies to the right. Keep at least twelve birds
  airborne. Start together through the first 75 m. Let the first island
  divide the flock near 100 m (20 seconds), then look for a third wing
  near 205 m (41 seconds) as the lower passage forks. Try drawing both
  wings together at 120–140 m and steering around the next reef as one.
  Local drafts point outwards near the two forks. Aqua and coral tips
  mark the paths taken there and stay with the birds as they regroup.
  The shore scrolls faster and gaps tighten gradually, both
  with limits. The distance stops when fewer than twelve remain.
  The rolling window reconstructs the same coast on retry. On narrow
  screens the viewport crops the far edge, preserving local input scale.

Compare helping one group repeatedly with switching between groups.
Try both mouse and touch. Check Retry restores all thirty birds, and
Choose flight returns to the selected preview.

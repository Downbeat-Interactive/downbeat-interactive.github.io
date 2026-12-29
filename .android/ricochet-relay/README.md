# Ricochet Relay — Android offline candidate

This is an isolated, unreleased Android candidate. It combines the Android menu
pin `1eacdea5f0f729a200e2252b25f44b5dd8442f7e` with the independently reviewed
changing-court source pin `c87e84b174ef1399a5166158c14b04d57cd5d831`. Only
the reviewed shared `game.js` and `arena.js` are imported. Nothing is deployed.
It bundles original game JavaScript, HTML and both adaptive music tracks from
`../../prototypes/2026-12-29-ricochet-relay` at build time. An Android-only adapter adds a Survival/Daily main menu, local audio and
reduced-motion settings, and freezes both simulation and audio during Android
interruptions. There is no internet permission, advertising SDK, analytics,
remote navigation or player account. Personal best scores stay locally in
WebView storage. App exit/process death ends the current run; completed scores
are retained. Daily opening and mode switching remain intact. No cloud score sync.
Pause uses the compact in-game icon or Android Back; paused runs can resume or
return to the main menu. Android Back at the main menu exits. Returning from a
background interruption requires Resume only if a run was in progress. Settings
remain local; the existing privacy policy opens from Settings.

## Build prerequisites

Android SDK platform 36 and compatible build tools, JDK 17 or 21,
Gradle 8.11.1, Python 3. Use an existing trusted Android Studio/SDK installation.
The project uses Android Gradle Plugin 8.10.1 and no third-party runtime library.
If Python is not named `python3` (Unix) or `python` (Windows),
pass `-PpythonExecutable=/path/to/python` to Gradle.

From this directory:

```
gradle :app:assembleDebug :app:bundleRelease
```

Outputs: `app/build/outputs/apk/debug/app-debug.apk` and
`app/build/outputs/bundle/release/app-release.aab`. The release bundle is
unsigned until an approved upload key and Play App Signing configuration are
available. The debug APK is a local test artifact, not a Play release.
Confirm the provisional application ID `games.downbeat.ricochetrelay` in Play
Console before first upload; after upload it is permanent.

## Checks before publishing

- Compile and inspect APK/AAB manifests and confirm there are no permissions.
- Install on an Android phone, ideally a Samsung S22, plus a tablet or split-screen.
  Test tap/drag, first star, timing, hazard hit feedback, audio playback/mute,
  pause and return from switching apps, lock screen, rotation and interruption.
- Test a fresh offline install in airplane mode, then complete a run, force
  stop and reopen to check local scores. Check both Survival and Daily and mode
  switching. Test a low-end device and a cutout/gesture navigation device.
- Verify actual display cutouts, 60/90/120 Hz behavior, audio routing, WebView
  compatibility and Play pre-launch report. A browser smoke test of the generated
  assets alone is not Android device evidence.
- Review the in-app privacy text and the separate `privacy-policy-draft.html`
  against the final merged manifest/data behavior. Publish a permanent public
  policy URL only with owner authorization. Keep the no-tracking/no-popup decision.
- App signing, Play developer eligibility, closed testing if applicable, Play
  listing assets, content rating, Data Safety, age-targeting and pricing are
  release tasks, not inferred from a source candidate.

Do not add signing credentials, local SDK paths or built binaries to Git.

### Windows standalone SDK packaging

Do not use the installed Windows `aapt2 link -A` for this project's nested assets:
the ZIP can contain literal backslashes in `assets/game\index.html`, which
Android AssetManager cannot open. Python on Windows normalizes `ZipInfo.filename`;
assert the unmodified `ZipInfo.orig_filename` instead. Link resources without
`-A`, then use `pack_local_assets.py apk RESOURCE_APK GENERATED_ASSETS` before
adding DEX, aligning and signing. For App Bundles, link resources with
`--proto-format` and no `-A`, then use
`pack_local_assets.py module PROTO_ZIP DEX_FILE GENERATED_ASSETS OUTPUT_ZIP`.
Validate the raw entry names in the final APK and bundle-generated universal APK.

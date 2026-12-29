#!/usr/bin/env python3
"""Package generated Android game files with canonical ZIP separators.

Windows aapt2 -A has produced literal backslashes in an APK central directory.
Adding just the allowlisted files after resource linking avoids that bug.
"""
from pathlib import Path
import sys
import zipfile

FILES = ("index.html", "game.js", "arena.js", "sound.js", "snapback.mp3", "redline.mp3")
PATHS = tuple("assets/game/" + name for name in FILES)

def add_assets(target, asset_root):
    for name, entry in zip(FILES, PATHS):
        target.writestr(entry, (asset_root / "game" / name).read_bytes(),
                        compress_type=zipfile.ZIP_DEFLATED)

def verify_assets(archive, asset_root, prefix=""):
    with zipfile.ZipFile(archive) as z:
        entries = [info.orig_filename for info in z.infolist()]
        expected = {prefix + name for name in PATHS}
        actual = {name for name in entries if name.startswith(prefix + "assets/")}
        if actual != expected or len(actual) != sum(n in expected for n in entries):
            raise RuntimeError("Unexpected raw asset entry names: " + repr(actual))
        if any("\\" in name for name in entries):
            raise RuntimeError("Backslash in raw ZIP member name")
        for name, entry in zip(FILES, PATHS):
            if z.read(prefix + entry) != (asset_root / "game" / name).read_bytes():
                raise RuntimeError("Bundled asset bytes differ: " + entry)

def main():
    mode, *args = sys.argv[1:]
    if mode == "apk":
        archive, asset_root = map(Path, args)
        with zipfile.ZipFile(archive, "a") as target:
            if any(i.orig_filename.startswith("assets/") for i in target.infolist()):
                raise RuntimeError("Resource APK already has assets; link without -A")
            add_assets(target, asset_root)
        verify_assets(archive, asset_root)
    elif mode == "module":
        proto, dex, asset_root, output = map(Path, args)
        with zipfile.ZipFile(proto) as src, zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as dst:
            for entry in src.infolist():
                raw = entry.orig_filename
                if raw.endswith("/"):
                    continue
                if "\\" in raw or raw.startswith(("assets/", "META-INF/")):
                    raise RuntimeError("Unexpected resource archive member: " + raw)
                name = "manifest/AndroidManifest.xml" if raw == "AndroidManifest.xml" else raw
                if name not in ("manifest/AndroidManifest.xml", "resources.pb") and not name.startswith("res/"):
                    raise RuntimeError("Unexpected resource archive member: " + raw)
                dst.writestr(name, src.read(entry))
            dst.writestr("dex/classes.dex", dex.read_bytes())
            add_assets(dst, asset_root)
        verify_assets(output, asset_root)
    elif mode == "verify":
        archive, asset_root, *prefix = args
        verify_assets(Path(archive), Path(asset_root), prefix[0] if prefix else "")
    else:
        raise SystemExit("Modes: apk, module, verify")

if __name__ == "__main__":
    main()

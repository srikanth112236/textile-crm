#!/usr/bin/env python
"""Convert downloaded Drive media into the app media library.

Input: a JSON file with a list of entries:
  [{"src": "<local downloaded path>", "driveId": "...", "driveName": "1 (1).JPG",
    "categoryPath": "oversize", "sku": "MTS22010"}]

Images -> server/media-library/mentoos/<categoryPath>/<sku>/NN.webp
          (max 1600px, WebP q82, EXIF stripped, order-preserving NN by input order per sku)
Videos -> server/media-library/mentoos/<categoryPath>/<sku>/video.mp4 (copied as-is)

Appends/updates server/media-library/mentoos/manifest.json keyed by driveId.
Re-running with the same entries is idempotent for the manifest; files are rewritten.
"""
import argparse
import hashlib
import json
import os
import shutil
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "..")
MEDIA_ROOT = os.path.join(ROOT, "server", "media-library", "mentoos")
MANIFEST = os.path.join(MEDIA_ROOT, "manifest.json")
MAX_DIM = 1600
WEBP_QUALITY = 82


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def load_manifest():
    if os.path.exists(MANIFEST):
        with open(MANIFEST, encoding="utf-8") as f:
            return json.load(f)
    return []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("entries_json")
    args = ap.parse_args()

    with open(args.entries_json, encoding="utf-8") as f:
        entries = json.load(f)

    manifest = load_manifest()
    by_drive_id = {m["driveId"]: m for m in manifest}
    # existing dest index per (categoryPath, sku) so re-runs keep numbering stable
    counters = {}
    for m in manifest:
        key = (m["categoryPath"], m["sku"])
        counters[key] = counters.get(key, 0) + 1

    os.makedirs(MEDIA_ROOT, exist_ok=True)
    results = []
    for e in entries:
        src = e["src"]
        if not os.path.exists(src):
            results.append({"driveName": e.get("driveName"), "error": f"missing src: {src}"})
            continue
        key = (e["categoryPath"], e["sku"])
        existing = by_drive_id.get(e["driveId"])
        if existing:
            # Re-run of an already-imported file: keep its dest path/number.
            dest_name = os.path.basename(existing["path"])
            dest_dir = os.path.join(MEDIA_ROOT, e["categoryPath"], e["sku"])
        else:
            counters[key] = counters.get(key, 0) + 1
            n = counters[key]
            dest_dir = os.path.join(MEDIA_ROOT, e["categoryPath"], e["sku"])
        os.makedirs(dest_dir, exist_ok=True)
        ext = os.path.splitext(e.get("driveName") or src)[1].lower()
        entry = {
            "driveId": e["driveId"],
            "driveName": e.get("driveName"),
            "categoryPath": e["categoryPath"],
            "sku": e["sku"],
            "srcBytes": os.path.getsize(src),
        }
        if ext in (".jpg", ".jpeg", ".png", ".webp"):
            if not existing:
                dest_name = f"{n:02d}.webp"
            dest = os.path.join(dest_dir, dest_name)
            with Image.open(src) as im:
                orig_dims = im.size
                im = im.convert("RGB")
                im.thumbnail((MAX_DIM, MAX_DIM), Image.LANCZOS)
                im.save(dest, "WEBP", quality=WEBP_QUALITY, method=6)
            entry.update({
                "path": f"mentoos/{e['categoryPath']}/{e['sku']}/{dest_name}",
                "type": "image",
                "width": im.size[0],
                "height": im.size[1],
                "origWidth": orig_dims[0],
                "origHeight": orig_dims[1],
                "bytes": os.path.getsize(dest),
                "sha256": sha256(dest),
            })
        elif ext in (".mp4", ".mov", ".webm"):
            if not existing:
                dest_name = "video.mp4" if ext == ".mp4" else f"video{ext}"
            dest = os.path.join(dest_dir, dest_name)
            shutil.copyfile(src, dest)
            entry.update({
                "path": f"mentoos/{e['categoryPath']}/{e['sku']}/{dest_name}",
                "type": "video",
                "bytes": os.path.getsize(dest),
                "sha256": sha256(dest),
            })
        else:
            results.append({"driveName": e.get("driveName"), "error": f"unsupported ext {ext}"})
            continue
        by_drive_id[entry["driveId"]] = entry
        results.append(entry)

    manifest = sorted(by_drive_id.values(), key=lambda m: (m["categoryPath"], m["sku"], m["path"]))
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")

    ok = [r for r in results if "path" in r]
    print(json.dumps({
        "processed": len(results),
        "ok": len(ok),
        "errors": [r for r in results if "path" not in r],
        "srcBytes": sum(r.get("srcBytes", 0) for r in ok),
        "destBytes": sum(r.get("bytes", 0) for r in ok),
        "manifestEntries": len(manifest),
        "items": [{"driveName": r["driveName"], "path": r["path"], "bytes": r["bytes"]} for r in ok],
    }, indent=2))


if __name__ == "__main__":
    main()

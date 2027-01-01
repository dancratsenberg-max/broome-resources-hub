#!/usr/bin/env python3
"""stage_hash.py: flat SHA-256 manifest over staging/read/out/.

The ledger step from the Dec 31, 2026 Deeds+Gus plan: before any seat or
script re-reads a saved page, check whether it changed. This script walks
staging/read/out/, hashes every file, and maintains
staging/read/hash_manifest.json:

    { "<relative path>": {"sha256": ..., "bytes": ..., "fetched_at": <file mtime>,
                          "source_url": <first URL in the file, if any>,
                          "hashed_at": <when this entry was written>} }

Files whose hash matches the existing manifest are skipped (their entries are
left untouched), so a rerun only writes new or changed entries. Prints a
one-line summary: total / new / changed / unchanged.

    python3 tools/stage_hash.py [--root staging/read/out] [--manifest staging/read/hash_manifest.json]

Report-only: never fetches, never deletes, never commits.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone

URL_RE = re.compile(r"https?://[^\s\"'<>\)\]]+")


def sha256_of(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def first_url(path):
    try:
        with open(path, "rb") as fh:
            head = fh.read(4096).decode("utf-8", "ignore")
    except OSError:
        return None
    m = URL_RE.search(head)
    return m.group(0) if m else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="staging/read/out")
    ap.add_argument("--manifest", default="staging/read/hash_manifest.json")
    args = ap.parse_args()

    root = args.root
    if not os.path.isdir(root):
        print(f"stage_hash: no such directory: {root}", file=sys.stderr)
        return 1

    manifest = {}
    if os.path.exists(args.manifest):
        with open(args.manifest, encoding="utf-8") as fh:
            manifest = json.load(fh)

    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    new = changed = unchanged = 0
    for dirpath, _dirs, names in os.walk(root):
        for name in sorted(names):
            full = os.path.join(dirpath, name)
            rel = os.path.relpath(full, ".").replace(os.sep, "/")
            digest = sha256_of(full)
            old = manifest.get(rel)
            if old and old.get("sha256") == digest:
                unchanged += 1
                continue
            st = os.stat(full)
            manifest[rel] = {
                "sha256": digest,
                "bytes": st.st_size,
                "fetched_at": datetime.fromtimestamp(st.st_mtime, timezone.utc).isoformat(timespec="seconds"),
                "source_url": first_url(full),
                "hashed_at": now,
            }
            if old:
                changed += 1
            else:
                new += 1

    if new or changed:
        with open(args.manifest, "w", encoding="utf-8") as fh:
            json.dump(manifest, fh, indent=1, sort_keys=True)
    total = len(manifest)
    print(f"stage_hash: {total} files in manifest | {new} new, {changed} changed, {unchanged} unchanged")
    return 0


if __name__ == "__main__":
    sys.exit(main())

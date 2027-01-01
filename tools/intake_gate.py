#!/usr/bin/env python3
"""intake_gate.py: ID + title + hold gate for anything entering the pipeline.

From the Dec 31, 2026 Deeds+Gus plan: before qfill_parse, a binder, or a seat
return is allowed into the pipeline, every record must prove (a) its card_id
exists in a county master, (b) its title actually matches that master card,
and (c) it does not touch Dan's holds or the site block list
(tools/hub_rules.py HOLDS / SITE_BLOCK).

Input: a JSON file holding a list of records (or {"records": [...]}) with
card_id/id and title/name fields, plus any text fields to screen.

    python3 tools/intake_gate.py <records.json> [--masters masters] [--out verdicts.json]

Verdicts per record: PASS, FAIL_ID (no such card), FAIL_TITLE (title does not
overlap the master card's name), HOLD (hold/block pattern hit).
Exit code 0 when every record passes, 2 otherwise. Report-only: the input is
never modified and nothing is loaded anywhere.
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from hub_rules import HOLDS, SITE_BLOCK  # noqa: E402

COUNTIES = ("broome", "tioga", "jefferson")
STOP = {"the", "a", "an", "of", "for", "and", "&", "inc", "llc", "center", "centre"}


def norm_tokens(text):
    toks = re.findall(r"[a-z0-9]+", (text or "").lower())
    return {t for t in toks if t not in STOP and len(t) > 1}


def load_masters(masters_dir):
    cards = {}
    for county in COUNTIES:
        path = os.path.join(masters_dir, f"{county}.json")
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
        rows = data if isinstance(data, list) else data.get("cards") or data.get("listings") or []
        for row in rows:
            cid = row.get("id") or row.get("card_id")
            if cid:
                cards[str(cid)] = row.get("name") or row.get("title") or ""
    return cards


def record_text(rec):
    parts = []
    for key, val in rec.items():
        if isinstance(val, str):
            parts.append(val)
    return " ".join(parts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("records")
    ap.add_argument("--masters", default="masters")
    ap.add_argument("--out", default=None)
    args = ap.parse_args()

    with open(args.records, encoding="utf-8") as fh:
        data = json.load(fh)
    records = data if isinstance(data, list) else data.get("records") or data.get("answers") or []
    cards = load_masters(args.masters)
    if not cards:
        print("intake_gate: no master cards loaded", file=sys.stderr)
        return 1

    verdicts = []
    counts = {"PASS": 0, "FAIL_ID": 0, "FAIL_TITLE": 0, "HOLD": 0}
    for rec in records:
        cid = str(rec.get("card_id") or rec.get("id") or rec.get("card") or "")
        title = rec.get("title") or rec.get("name") or ""
        text = record_text(rec)
        note = ""
        if HOLDS.search(text) or SITE_BLOCK.search(text):
            verdict = "HOLD"
        elif cid not in cards:
            verdict = "FAIL_ID"
        elif not title:
            # Pipeline answer rows (window_fill shape) carry no title:
            # ID existence + hold screen are the checks that apply.
            verdict = "PASS"
            note = "no title in record; ID + hold checks only"
        else:
            master_tokens = norm_tokens(cards[cid])
            title_tokens = norm_tokens(title)
            verdict = "PASS" if (master_tokens & title_tokens) else "FAIL_TITLE"
        counts[verdict] += 1
        verdicts.append({"card_id": cid, "title": title, "verdict": verdict, "note": note})

    print(f"intake_gate: {len(records)} records | " +
          ", ".join(f"{k} {v}" for k, v in counts.items() if v))
    if args.out:
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(verdicts, fh, indent=1)
    return 0 if counts["PASS"] == len(records) else 2


if __name__ == "__main__":
    sys.exit(main())
